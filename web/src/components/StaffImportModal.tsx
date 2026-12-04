import { useState, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileSpreadsheet,
  FileText,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useScreenSize } from "./ui";
import {
  buildGoogleSheetsCsvUrl,
  downloadStaffTemplateXlsx,
  exportCredentialsXlsx,
  generateTempPassword,
  parseDocxBuffer,
  parseStaffText,
  parseXlsxBuffer,
  transliterateCyrillic,
  type ImportedStaffDraft,
} from "../staffImport";
import type { Role } from "../types";
import { humanError } from "../utils";

interface BulkResultItem {
  full_name: string;
  email: string;
  ok: boolean;
  error?: string;
}

export function StaffImportModal({
  schoolName,
  invokeAdminUsers,
  onClose,
  onImported,
}: {
  schoolName: string;
  invokeAdminUsers: (body: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
  onImported: (createdCount: number) => void;
}) {
  const { isCompact } = useScreenSize();
  const [sourceTab, setSourceTab] = useState<"file" | "paste" | "sheets">("file");
  const [defaultDomain, setDefaultDomain] = useState("school.local");
  const [useSharedPassword, setUseSharedPassword] = useState(false);
  const [sharedPassword, setSharedPassword] = useState(() => generateTempPassword(12));
  const [pasteText, setPasteText] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");

  const [drafts, setDrafts] = useState<ImportedStaffDraft[]>([]);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<BulkResultItem[] | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const importOptions = {
    defaultDomain,
    sharedPassword: useSharedPassword ? sharedPassword : "",
  };

  function applyParsed(items: ImportedStaffDraft[]) {
    if (items.length === 0) {
      setError("Не удалось найти имена сотрудников. Проверьте формат файла или вставьте список ФИО построчно.");
      return;
    }
    setError(null);
    setResults(null);
    setDrafts(items.slice(0, 100));
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Файл слишком большой (максимум 10 МБ)");
      return;
    }
    setParsing(true);
    setError(null);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".xlsx")) {
        const buf = await file.arrayBuffer();
        applyParsed(await parseXlsxBuffer(buf, importOptions));
      } else if (lower.endsWith(".docx")) {
        const buf = await file.arrayBuffer();
        applyParsed(await parseDocxBuffer(buf, importOptions));
      } else if (lower.endsWith(".csv") || lower.endsWith(".tsv") || lower.endsWith(".txt")) {
        const text = await file.text();
        applyParsed(parseStaffText(text, importOptions));
      } else {
        setError("Поддерживаются файлы Excel (.xlsx), Word (.docx), а также .csv / .txt");
      }
    } catch (err) {
      setError(humanError(err));
    } finally {
      setParsing(false);
    }
  }

  function handleParsePaste() {
    applyParsed(parseStaffText(pasteText, importOptions));
  }

  async function handleLoadGoogleSheets() {
    const csvUrl = buildGoogleSheetsCsvUrl(sheetUrl);
    if (!csvUrl) {
      setError("Вставьте ссылку вида https://docs.google.com/spreadsheets/d/...");
      return;
    }
    setParsing(true);
    setError(null);
    try {
      const res = await fetch(csvUrl);
      if (!res.ok) {
        throw new Error(
          "Таблица закрыта или недоступна. Откройте доступ «Все, у кого есть ссылка» или просто скопируйте столбец и вставьте во вкладке «Вставить список»",
        );
      }
      const csvText = await res.text();
      if (/<!doctype html|<html/i.test(csvText.slice(0, 200))) {
        throw new Error(
          "Google Таблица требует авторизации. Откройте «Доступ для всех по ссылке» либо скопируйте строки и вставьте через вкладку «Вставить список»",
        );
      }
      applyParsed(parseStaffText(csvText, importOptions));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        msg.includes("Failed to fetch")
          ? "Браузер заблокировал прямой запрос к Google Таблице. Откройте таблицу, выделите имена (Ctrl+C) и вставьте их во вкладке «Вставить список»."
          : msg,
      );
    } finally {
      setParsing(false);
    }
  }

  function updateDraft(idx: number, patch: Partial<ImportedStaffDraft>) {
    setDrafts((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        if (patch.full_name !== undefined && item.autoEmail && patch.email === undefined) {
          const dom = defaultDomain.replace(/^@/, "").trim() || "school.local";
          next.email = `${transliterateCyrillic(patch.full_name).slice(0, 36)}@${dom}`;
        }
        if (patch.email !== undefined) next.autoEmail = false;
        return next;
      }),
    );
  }

  function addEmptyRow() {
    const dom = defaultDomain.replace(/^@/, "").trim() || "school.local";
    setDrafts((prev) => [
      ...prev,
      {
        full_name: "",
        email: `teacher${prev.length + 1}@${dom}`,
        password: useSharedPassword && sharedPassword.length >= 8 ? sharedPassword : generateTempPassword(),
        role: "teacher",
        autoEmail: true,
      },
    ]);
  }

  async function handleSubmit() {
    const valid = drafts.filter((d) => d.full_name.trim().length >= 2);
    if (valid.length === 0) {
      setError("Добавьте хотя бы одного сотрудника");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = (await invokeAdminUsers({
        action: "bulk_create",
        items: valid.map((d) => ({
          full_name: d.full_name.trim(),
          email: d.email.trim().toLowerCase(),
          password: d.password,
          role: d.role,
        })),
      })) as { results?: BulkResultItem[]; created?: number };
      const list = res.results ?? [];
      setResults(list);
      const okCount = res.created ?? list.filter((r) => r.ok).length;
      if (okCount > 0) onImported(okCount);
    } catch (err) {
      setError(humanError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const createdDrafts = results
    ? drafts.filter((d) => results.some((r) => r.ok && r.email === d.email.trim().toLowerCase()))
    : [];

  async function copyCreatedList() {
    const text = createdDrafts
      .map((u) => `${u.full_name} — Логин: ${u.email} | Пароль: ${u.password}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2500);
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="modal-backdrop" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className="modal !max-w-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>
            <FileSpreadsheet className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            Импорт учителей (Excel / Word / Google Таблицы)
          </h2>
          <button type="button" className="sm" onClick={onClose} aria-label="Закрыть">
            <X className="h-4 w-4" />
          </button>
        </div>

        {results ? (
          <div className="space-y-4">
            <div className="success flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span>
                Создано сотрудников: <strong>{results.filter((r) => r.ok).length}</strong> из{" "}
                <strong>{results.length}</strong>
              </span>
            </div>

            {createdDrafts.length > 0 && (
              <div className="flex flex-wrap gap-2 rounded-lg border border-blue-200 bg-blue-50/80 p-3 dark:border-blue-900 dark:bg-blue-950/40">
                <button
                  type="button"
                  className="primary sm"
                  data-no-telemetry
                  onClick={() => exportCredentialsXlsx(createdDrafts, schoolName)}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Скачать логины и пароли (.xlsx)
                </button>
                <button type="button" className="sm" data-no-telemetry onClick={copyCreatedList}>
                  <Copy className="h-3.5 w-3.5" />
                  {copiedCreds ? "Скопировано!" : "Копировать для отправки"}
                </button>
                <span className="w-full text-[11px] text-slate-600 dark:text-slate-300">
                  Сохраните ведомость сразу: пароли генерируются один раз и не хранятся в открытом виде.
                </span>
              </div>
            )}

            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {results.map((r, i) => (
                <div
                  key={`${r.email}-${i}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.full_name}</div>
                    <div className="truncate text-slate-500">{r.email}</div>
                  </div>
                  {r.ok ? (
                    <span className="badge ok">Создан</span>
                  ) : (
                    <span className="badge err" title={r.error}>
                      {r.error ?? "Ошибка"}
                    </span>
                  )}
                </div>
              ))}
            </div>

            <div className="modal-footer">
              <button type="button" className="primary" onClick={onClose}>
                Готово
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Способ загрузки */}
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                className={`sm border-0 ${sourceTab === "file" ? "bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-300" : "bg-transparent"}`}
                onClick={() => setSourceTab("file")}
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate">Файл</span>
              </button>
              <button
                type="button"
                className={`sm border-0 ${sourceTab === "paste" ? "bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-300" : "bg-transparent"}`}
                onClick={() => setSourceTab("paste")}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span className="truncate">Вставить</span>
              </button>
              <button
                type="button"
                className={`sm border-0 ${sourceTab === "sheets" ? "bg-white text-blue-700 shadow-sm dark:bg-slate-900 dark:text-blue-300" : "bg-transparent"}`}
                onClick={() => setSourceTab("sheets")}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span className="truncate">Google Sheets</span>
              </button>
            </div>

            {sourceTab === "file" && (
              <div className="space-y-3 rounded-lg border border-dashed border-blue-300 bg-blue-50/40 p-4 dark:border-blue-800 dark:bg-blue-950/20">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Выберите файл <strong>Excel (.xlsx)</strong>, документ <strong>Word (.docx)</strong> со списком или таблицей учителей, либо <strong>CSV</strong>.
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="primary inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                    {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    <span>Выбрать файл (.xlsx / .docx / .csv)</span>
                    <input
                      type="file"
                      accept=".xlsx,.docx,.csv,.tsv,.txt"
                      className="hidden"
                      onChange={handleFileChange}
                      disabled={parsing}
                    />
                  </label>
                  <button type="button" className="sm" onClick={() => downloadStaffTemplateXlsx()}>
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Скачать шаблон Excel
                  </button>
                </div>
              </div>
            )}

            {sourceTab === "paste" && (
              <div className="space-y-2.5">
                <textarea
                  rows={5}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={"Скопируйте имена или столбцы из Google Таблиц, Excel или Word и вставьте сюда:\nИванова Мария Петровна\nРахимов Фарход Бахтиёрович\nКаримова Дилноза\tdilnoza@school.uz\tУчитель"}
                  className="w-full font-mono text-xs"
                />
                <button type="button" className="primary sm" onClick={handleParsePaste} disabled={!pasteText.trim()}>
                  Распознать список
                </button>
              </div>
            )}

            {sourceTab === "sheets" && (
              <div className="space-y-2.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  В таблице включите «Настройки доступа → Все, у кого есть ссылка (Читатель)» и вставьте ссылку ниже. Если таблица закрыта — скопируйте ячейки (Ctrl+C) и используйте вкладку <strong>«Вставить»</strong>.
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    value={sheetUrl}
                    onChange={(e) => setSheetUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    className="min-w-[220px] flex-1"
                  />
                  <button
                    type="button"
                    className="primary sm"
                    onClick={handleLoadGoogleSheets}
                    disabled={parsing || !sheetUrl.trim()}
                  >
                    {parsing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Загрузить из Google Sheets
                  </button>
                </div>
              </div>
            )}

            {/* Настройки автогенерации для списков только из имён */}
            <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-2 dark:bg-slate-800/50">
              <label>
                Домен для авто-логина (если email не указан)
                <input
                  type="text"
                  value={defaultDomain}
                  onChange={(e) => setDefaultDomain(e.target.value)}
                  placeholder="school.local"
                />
              </label>
              <div className="space-y-1.5">
                <label className="inline-check !pb-0">
                  <input
                    type="checkbox"
                    checked={useSharedPassword}
                    onChange={(e) => setUseSharedPassword(e.target.checked)}
                  />
                  Единый временный пароль для всех
                </label>
                {useSharedPassword ? (
                  <input
                    type="text"
                    value={sharedPassword}
                    onChange={(e) => setSharedPassword(e.target.value)}
                    minLength={8}
                    placeholder="Минимум 8 символов"
                    className="w-full"
                  />
                ) : (
                  <div className="muted text-[11px]">Будут созданы случайные 10-значные пароли каждому</div>
                )}
              </div>
            </div>

            {error && (
              <div className="error flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Предпросмотр */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Предпросмотр ({drafts.length})
                </span>
                <button type="button" className="sm" onClick={addEmptyRow}>
                  <Plus className="h-3.5 w-3.5" />
                  Добавить строку
                </button>
              </div>

              {drafts.length > 0 &&
                (isCompact ? (
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {drafts.map((d, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-700"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={d.full_name}
                            onChange={(e) => updateDraft(idx, { full_name: e.target.value })}
                            placeholder="ФИО"
                            className="flex-1 !py-1 text-xs"
                          />
                          <button
                            type="button"
                            className="sm danger-outline h-7 w-7 p-0"
                            onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Удалить строку"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="email"
                            value={d.email}
                            onChange={(e) => updateDraft(idx, { email: e.target.value })}
                            placeholder="Email"
                            className="!py-1 text-xs"
                          />
                          <select
                            value={d.role}
                            onChange={(e) => updateDraft(idx, { role: e.target.value as Role })}
                            className="!py-1 text-xs"
                          >
                            <option value="teacher">Учитель</option>
                            <option value="admin">Завуч</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700">
                    <table>
                      <thead>
                        <tr>
                          <th>ФИО</th>
                          <th>Email (логин)</th>
                          <th>Роль</th>
                          <th>Пароль</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {drafts.map((d, idx) => (
                          <tr key={idx}>
                            <td className="!p-1.5">
                              <input
                                type="text"
                                value={d.full_name}
                                onChange={(e) => updateDraft(idx, { full_name: e.target.value })}
                                className="w-full !py-1 text-xs"
                              />
                            </td>
                            <td className="!p-1.5">
                              <input
                                type="email"
                                value={d.email}
                                onChange={(e) => updateDraft(idx, { email: e.target.value })}
                                className="w-full !py-1 text-xs"
                              />
                            </td>
                            <td className="!p-1.5">
                              <select
                                value={d.role}
                                onChange={(e) => updateDraft(idx, { role: e.target.value as Role })}
                                className="!py-1 text-xs"
                              >
                                <option value="teacher">Учитель</option>
                                <option value="admin">Завуч</option>
                              </select>
                            </td>
                            <td className="!p-1.5">
                              <input
                                type="text"
                                value={d.password}
                                onChange={(e) => updateDraft(idx, { password: e.target.value })}
                                className="w-28 !py-1 font-mono text-xs"
                              />
                            </td>
                            <td className="!p-1.5">
                              <button
                                type="button"
                                className="sm danger-outline h-7 w-7 p-0"
                                onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                                aria-label="Удалить строку"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
            </div>

            <div className="modal-footer">
              <button type="button" onClick={onClose}>
                Отмена
              </button>
              <button
                type="button"
                className="primary"
                disabled={submitting || drafts.length === 0}
                onClick={handleSubmit}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {submitting ? "Создание аккаунтов…" : `Создать (${drafts.length})`}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
