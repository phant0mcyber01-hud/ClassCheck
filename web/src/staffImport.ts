import type { Role } from "./types";

const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024;
const MAX_UNCOMPRESSED_XML_CHARS = 5 * 1024 * 1024;

function sanitizeSpreadsheetCell(value: string | null | undefined): string {
  const s = String(value ?? "");
  if (!s) return "";
  if (/^[\t\r\n ]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

export interface ImportedStaffDraft {
  full_name: string;
  email: string;
  password: string;
  role: Role;
  autoEmail: boolean;
}

const CYR_MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  ў: "o", қ: "q", ғ: "g", ҳ: "h",
};

export function transliterateCyrillic(input: string): string {
  let out = "";
  for (const ch of input.toLowerCase()) {
    if (ch in CYR_MAP) out += CYR_MAP[ch];
    else if (/[a-z0-9]/.test(ch)) out += ch;
    else if (/[\s._-]/.test(ch)) out += ".";
  }
  return out.replace(/\.+/g, ".").replace(/^\.|\.$/g, "") || "teacher";
}

export function generateTempPassword(length = 10): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join("");
}

export function buildGoogleSheetsCsvUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  const idMatch = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  if (!idMatch) return null;
  const gidMatch = /[?#&]gid=(\d+)/.exec(trimmed);
  const base = `https://docs.google.com/spreadsheets/d/${idMatch[1]}/export?format=csv`;
  return gidMatch ? `${base}&gid=${gidMatch[1]}` : base;
}

function splitCsvLine(line: string, sep: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function detectDelimiter(lines: string[]): string | null {
  const sample = lines.slice(0, 5).join("\n");
  if (sample.includes("\t")) return "\t";
  if (sample.includes(";")) return ";";
  if (sample.includes(",")) return ",";
  return null;
}

function isHeaderRow(cells: string[]): boolean {
  const joined = cells.map((c) => c.toLowerCase().trim()).join(" ");
  if (!joined) return false;
  const first = (cells[0] ?? "").toLowerCase().trim();
  const headerFirstWords = [
    "фио",
    "ф.и.о",
    "ф.и.о.",
    "имя",
    "фамилия",
    "сотрудник",
    "учитель",
    "преподаватель",
    "педагог",
    "full_name",
    "fullname",
    "name",
    "№",
    "#",
  ];
  return headerFirstWords.some((w) => first === w || first.startsWith(`${w} `)) ||
    /\b(фио|email|почта|пароль|роль)\b/i.test(joined) && !joined.includes("@");
}

function normalizeName(raw: string): string {
  return raw
    .replace(/^\s*(?:\d+[.)]\s*|[-–—•*]\s+)/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function parseRoleCell(raw: string | undefined): Role {
  const v = (raw ?? "").toLowerCase();
  if (v.includes("завуч") || v.includes("админ") || v.includes("директор") || v === "admin") {
    return "admin";
  }
  return "teacher";
}

function parseTableRows(
  rows: string[][],
  options: { defaultDomain?: string; sharedPassword?: string } = {},
): ImportedStaffDraft[] {
  const domain = (options.defaultDomain ?? "school.local").replace(/^@/, "").trim() || "school.local";
  const shared = (options.sharedPassword ?? "").trim();
  const nonEmpty = rows
    .map((r) => r.map((c) => c.trim()))
    .filter((r) => r.some((c) => c.length > 0));

  if (nonEmpty.length === 0) return [];
  const startIdx = isHeaderRow(nonEmpty[0]) ? 1 : 0;

  const usedEmails = new Set<string>();
  const drafts: ImportedStaffDraft[] = [];

  for (let i = startIdx; i < nonEmpty.length; i++) {
    const row = nonEmpty[i];
    // Skip pure row-number column (e.g. "1 | Иванова Мария")
    const cols = /^\d+$/.test(row[0] ?? "") && row.length > 1 ? row.slice(1) : row;

    let fullName = "";
    let email = "";
    let password = "";
    let role: Role = "teacher";

    if (cols.length === 1) {
      const single = cols[0];
      const emailMatch = /([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i.exec(single);
      if (emailMatch) {
        email = emailMatch[1].toLowerCase();
        fullName = normalizeName(single.replace(emailMatch[0], "").replace(/[<>()[\]—–-]+/g, " "));
      } else {
        fullName = normalizeName(single);
      }
    } else {
      for (const cell of cols) {
        if (!cell) continue;
        if (!email && /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(cell)) {
          email = cell.toLowerCase();
        } else if (
          /^(учитель|завуч|админ|администратор|директор|teacher|admin)$/i.test(cell)
        ) {
          role = parseRoleCell(cell);
        } else if (!fullName) {
          fullName = normalizeName(cell);
        } else if (!password && cell.length >= 8 && !/\s/.test(cell)) {
          password = cell;
        } else if (parseRoleCell(cell) === "admin") {
          role = "admin";
        }
      }
    }

    if (!fullName || fullName.length < 2) continue;

    let autoEmail = false;
    if (!email) {
      autoEmail = true;
      const baseSlug = transliterateCyrillic(fullName).slice(0, 36);
      let candidate = `${baseSlug}@${domain}`;
      let n = 2;
      while (usedEmails.has(candidate)) {
        candidate = `${baseSlug}${n}@${domain}`;
        n++;
      }
      email = candidate;
    }
    usedEmails.add(email);

    if (!password || password.length < 8) {
      password = shared.length >= 8 ? shared : generateTempPassword();
    }

    drafts.push({
      full_name: fullName,
      email,
      password,
      role,
      autoEmail,
    });
  }

  return drafts;
}

export function parseStaffText(
  raw: string,
  options: { defaultDomain?: string; sharedPassword?: string } = {},
): ImportedStaffDraft[] {
  const lines = raw
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];
  const sep = detectDelimiter(lines);
  const rows = sep
    ? lines.map((l) => splitCsvLine(l, sep))
    : lines.map((l) => [l]);

  return parseTableRows(rows, options);
}

function unescapeXml(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function extractWordParagraphText(xml: string): string {
  const cleaned = xml
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<w:(?:br|cr)\b[^>]*\/>/g, "\n");
  const textParts: string[] = [];
  const re = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cleaned)) !== null) {
    textParts.push(unescapeXml(m[1]));
  }
  return textParts.join("").trim();
}

export function extractRowsFromDocxXml(xml: string): string[][] {
  const rows: string[][] = [];
  let remaining = xml;

  // 1. Extract tables first and strip them from remaining text
  const tableRe = /<w:tbl\b[\s\S]*?<\/w:tbl>/g;
  const tables = xml.match(tableRe) ?? [];
  for (const tbl of tables) {
    const trMatches = tbl.match(/<w:tr\b[\s\S]*?<\/w:tr>/g) ?? [];
    for (const tr of trMatches) {
      const tcMatches = tr.match(/<w:tc\b[\s\S]*?<\/w:tc>/g) ?? [];
      const rowCells = tcMatches.map((tc) => {
        const pMatches = tc.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [tc];
        return pMatches
          .map(extractWordParagraphText)
          .filter(Boolean)
          .join(" ")
          .trim();
      });
      if (rowCells.some(Boolean)) rows.push(rowCells);
    }
    remaining = remaining.replace(tbl, "");
  }

  // 2. Extract standalone paragraphs outside tables
  const pMatches = remaining.match(/<w:p\b[\s\S]*?<\/w:p>/g) ?? [];
  for (const p of pMatches) {
    const text = extractWordParagraphText(p);
    if (!text) continue;
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.includes("\t")) rows.push(trimmed.split("\t").map((c) => c.trim()));
      else rows.push([trimmed]);
    }
  }

  return rows;
}

export async function parseDocxBuffer(
  buffer: ArrayBuffer | Uint8Array,
  options: { defaultDomain?: string; sharedPassword?: string } = {},
): Promise<ImportedStaffDraft[]> {
  if (buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
    throw new Error("Файл слишком большой (максимум 10 МБ)");
  }
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error("Неверный файл Word (.docx): отсутствует word/document.xml");
  }
  const xml = await docFile.async("string");
  if (xml.length > MAX_UNCOMPRESSED_XML_CHARS) {
    throw new Error("Документ Word слишком объёмный для импорта");
  }
  const rows = extractRowsFromDocxXml(xml);
  return parseTableRows(rows, options);
}

function cellValueToString(val: unknown): string {
  if (val == null) return "";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val).trim();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "object") {
    const obj = val as Record<string, unknown>;
    if ("text" in obj && typeof obj.text === "string") return obj.text.trim();
    if ("result" in obj && obj.result != null) return cellValueToString(obj.result);
    if ("richText" in obj && Array.isArray(obj.richText)) {
      return obj.richText.map((r) => String((r as { text?: unknown }).text ?? "")).join("").trim();
    }
  }
  return String(val).trim();
}

export async function parseXlsxBuffer(
  buffer: ArrayBuffer | Uint8Array,
  options: { defaultDomain?: string; sharedPassword?: string } = {},
): Promise<ImportedStaffDraft[]> {
  if (buffer.byteLength > MAX_IMPORT_FILE_BYTES) {
    throw new Error("Файл слишком большой (максимум 10 МБ)");
  }
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as ArrayBuffer);
  const ws = wb.worksheets.find((sheet) => sheet.rowCount > 0) ?? wb.worksheets[0];
  if (!ws) return [];

  const rows: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    if (rows.length >= 500) return;
    const vals = row.values as unknown[];
    const cells = vals.slice(1).map(cellValueToString);
    if (cells.some(Boolean)) rows.push(cells);
  });
  return parseTableRows(rows, options);
}

export async function downloadStaffTemplateXlsx(): Promise<void> {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Сотрудники");
  const header = ws.addRow(["ФИО", "Email (необязательно)", "Роль (Учитель / Завуч)", "Пароль (необязательно)"]);
  header.font = { bold: true };
  header.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
  });
  ws.addRow(["Иванова Мария Петровна", "ivanova@school.local", "Учитель", ""]);
  ws.addRow(["Рахимов Фарход Бахтиёрович", "", "Завуч", ""]);
  ws.addRow(["Каримова Дилноза Анваровна", "", "Учитель", ""]);
  ws.columns = [{ width: 32 }, { width: 28 }, { width: 24 }, { width: 24 }];

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "shablon_uchiteley.xlsx";
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportCredentialsXlsx(
  items: Array<{ full_name: string; email: string; password: string; role: Role }>,
  schoolName: string,
): Promise<void> {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Учётные данные");
  ws.addRow([sanitizeSpreadsheetCell(`${schoolName} — Логины и временные пароли сотрудников`)]).font = { bold: true, size: 13 };
  ws.addRow(["Передайте каждому сотруднику лично. После входа рекомендуется сохранить пароль в Face ID / менеджер паролей."]);
  ws.addRow([]);
  const h = ws.addRow(["ФИО", "Email (логин)", "Временный пароль", "Роль"]);
  h.font = { bold: true };
  h.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
  });
  for (const u of items) {
    ws.addRow([
      sanitizeSpreadsheetCell(u.full_name),
      sanitizeSpreadsheetCell(u.email),
      sanitizeSpreadsheetCell(u.password),
      u.role === "admin" ? "Завуч" : "Учитель",
    ]);
  }
  ws.columns = [{ width: 34 }, { width: 30 }, { width: 20 }, { width: 16 }];

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "loginy_uchiteley.xlsx";
  a.click();
  URL.revokeObjectURL(url);
}
