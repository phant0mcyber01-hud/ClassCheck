import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import {
  buildGoogleSheetsCsvUrl,
  parseDocxBuffer,
  parseStaffText,
  parseXlsxBuffer,
  transliterateCyrillic,
} from "../src/staffImport.ts";

test("транслитерация и генерация URL экспорта Google Таблиц", () => {
  assert.equal(transliterateCyrillic("Иванова Мария Петровна"), "ivanova.mariya.petrovna");
  assert.equal(
    buildGoogleSheetsCsvUrl("https://docs.google.com/spreadsheets/d/1AbCDefGhI_jkl-123/edit#gid=456789"),
    "https://docs.google.com/spreadsheets/d/1AbCDefGhI_jkl-123/export?format=csv&gid=456789",
  );
  assert.equal(buildGoogleSheetsCsvUrl("https://example.com/not-a-sheet"), null);
});

test("парсинг списка одних только имён (Word / заметки) и вставки из Google Sheets (TSV/CSV)", () => {
  const fromNames = parseStaffText(
    "1. Иванова Мария Петровна\n2) Иванова Мария Петровна\n- Рахимов Фарход Бахтиёрович",
    { defaultDomain: "lyceum1.uz", sharedPassword: "SchoolPass123" },
  );
  assert.equal(fromNames.length, 3);
  assert.equal(fromNames[0].full_name, "Иванова Мария Петровна");
  assert.equal(fromNames[0].email, "ivanova.mariya.petrovna@lyceum1.uz");
  assert.equal(fromNames[1].email, "ivanova.mariya.petrovna2@lyceum1.uz");
  assert.equal(fromNames[0].password, "SchoolPass123");
  assert.equal(fromNames[0].role, "teacher");

  const tsv = [
    "ФИО\tEmail\tРоль",
    "Каримова Дилноза Анваровна\tdilnoza@school.uz\tУчитель",
    "Турсунов Шерзод\t\tЗавуч",
  ].join("\n");
  const fromTsv = parseStaffText(tsv);
  assert.equal(fromTsv.length, 2);
  assert.equal(fromTsv[0].email, "dilnoza@school.uz");
  assert.equal(fromTsv[0].role, "teacher");
  assert.equal(fromTsv[1].role, "admin");
  assert.ok(fromTsv[1].password.length >= 8);
});

test("парсинг реального файла Excel (.xlsx)", async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Учителя");
  ws.addRow(["ФИО", "Email", "Роль"]);
  ws.addRow(["Смирнова Анна Сергеевна", "smirnova@school.ru", "Учитель"]);
  ws.addRow(["Петров Алексей Иванович", "", "Завуч"]);
  const buf = await wb.xlsx.writeBuffer();

  const parsed = await parseXlsxBuffer(buf, { defaultDomain: "gym1.ru" });
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].full_name, "Смирнова Анна Сергеевна");
  assert.equal(parsed[0].email, "smirnova@school.ru");
  assert.equal(parsed[1].email, "petrov.aleksey.ivanovich@gym1.ru");
  assert.equal(parsed[1].role, "admin");
});

test("парсинг реального документа Word (.docx) с абзацами и таблицей", async () => {
  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
  <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:body>
      <w:p><w:r><w:t>1. Алимова Нодира Рустамовна</w:t></w:r></w:p>
      <w:tbl>
        <w:tr>
          <w:tc><w:p><w:r><w:t>Касимов Бобур</w:t></w:r></w:p></w:tc>
          <w:tc><w:p><w:r><w:t>kasimov@school.uz</w:t></w:r></w:p></w:tc>
          <w:tc><w:p><w:r><w:t>Завуч</w:t></w:r></w:p></w:tc>
        </w:tr>
      </w:tbl>
    </w:body>
  </w:document>`;

  const zip = new JSZip();
  zip.file("word/document.xml", docXml);
  const buf = await zip.generateAsync({ type: "arraybuffer" });

  const parsed = await parseDocxBuffer(buf, { defaultDomain: "school5.ru" });
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].full_name, "Касимов Бобур");
  assert.equal(parsed[0].email, "kasimov@school.uz");
  assert.equal(parsed[0].role, "admin");
  assert.equal(parsed[1].full_name, "Алимова Нодира Рустамовна");
  assert.equal(parsed[1].email, "alimova.nodira.rustamovna@school5.ru");
});
