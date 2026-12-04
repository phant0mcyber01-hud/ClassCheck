import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  dayKeyInTz,
  daysBetween,
  detectIosInAppBrowser,
  formatDateTime,
  formatMinutes,
  formatTime,
  humanError,
  maskEmail,
  maskFullName,
  monthBounds,
  sanitizeSpreadsheetCell,
  sanitizeTelemetryMetadata,
  sanitizeTelemetryRoute,
  sanitizeTelemetryText,
  todayInTz,
  toLocalInput,
} from "../src/utils.ts";

test("защита функций дат и часовых поясов от невалидных входных данных", () => {
  assert.equal(formatTime(null, "Asia/Tashkent"), "—");
  assert.equal(formatTime("invalid-date", "Asia/Tashkent"), "—");
  assert.equal(formatDateTime("not-a-date", "Invalid/Zone"), "—");
  assert.match(formatTime("2026-11-22T05:30:00Z", "Invalid/Zone"), /^\d{2}:\d{2}$/);
  assert.match(toLocalInput("bad", "Invalid/Zone"), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  assert.match(todayInTz("Invalid/Zone"), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(dayKeyInTz("bad-iso", "Asia/Tashkent"), "");
  assert.equal(dayKeyInTz("2026-11-22T20:30:00Z", "Asia/Tashkent"), "2026-11-23");
  assert.equal(dayKeyInTz("2026-11-22T20:30:00Z", "Invalid/Zone"), "2026-11-22");

  // Пустой или некорректный месяц не вызывает RangeError
  const fallbackMonth = monthBounds("");
  assert.match(fallbackMonth.from, /^\d{4}-\d{2}-01$/);
  assert.ok(fallbackMonth.days.length >= 28);

  const feb2024 = monthBounds("2024-02");
  assert.equal(feb2024.from, "2024-02-01");
  assert.equal(feb2024.to, "2024-02-29");

  assert.deepEqual(daysBetween("", "2026-11-22"), []);
  assert.deepEqual(daysBetween("2026-11-25", "2026-11-20"), []);
  assert.deepEqual(daysBetween("bad", "2026-11-20"), []);
  assert.equal(daysBetween("2026-11-20", "2026-11-22").length, 3);
  assert.equal(formatMinutes(-5), "0:00");
  assert.equal(formatMinutes(125), "2:05");
});

test("маскировка email и ФИО (защита ПДн)", () => {
  assert.equal(maskEmail("teacher@school.ru"), "t***r@school.ru");
  assert.equal(maskEmail("ab@school.ru"), "a***@school.ru");
  assert.equal(maskEmail(null), "—");

  assert.equal(maskFullName("Иванова Мария Петровна"), "Иванова М. П.");
  assert.equal(maskFullName("Иван"), "Ив***");
  assert.equal(maskFullName(""), "—");
});

test("санитизация текста, маршрутов и метаданных телеметрии", () => {
  const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.sig_xyz";
  const dirtyText = `Ошибка входа teacher@school.ru c token=${jwt} password=Secret99 gps 55.751244, 37.618423`;
  const cleanText = sanitizeTelemetryText(dirtyText);
  assert.ok(!cleanText.includes(jwt));
  assert.ok(!cleanText.includes("Secret99"));
  assert.ok(!cleanText.includes("teacher@school.ru"));
  assert.ok(!cleanText.includes("55.751244"));
  assert.ok(cleanText.includes("t***r@school.ru"));
  assert.ok(cleanText.includes("[COORDS_REDACTED]"));

  const dirtyRoute = "/journal?user=123e4567-e89b-12d3-a456-426614174000&token=mySecret&date=2026-11-22";
  const cleanRoute = sanitizeTelemetryRoute(dirtyRoute);
  assert.ok(cleanRoute.includes("user=%5Bid%5D") || cleanRoute.includes("user=[id]"));
  assert.ok(!cleanRoute.includes("123e4567-e89b-12d3-a456-426614174000"));
  assert.ok(!cleanRoute.includes("mySecret"));
  assert.ok(cleanRoute.includes("date=2026-11-22"));

  const cleanMeta = sanitizeTelemetryMetadata({
    password: "123",
    token: "abc",
    lat: 55.75,
    lng: 37.61,
    rawId: "cred",
    nested: { authorization: "Bearer x", note: "ok" },
    platform: "iPhone (iOS)",
    detail: "Failed for zavuch@school.ru",
  });
  assert.equal("password" in cleanMeta, false);
  assert.equal("token" in cleanMeta, false);
  assert.equal("lat" in cleanMeta, false);
  assert.equal("lng" in cleanMeta, false);
  assert.equal("rawId" in cleanMeta, false);
  assert.deepEqual(cleanMeta.nested, { note: "ok" });
  assert.equal(cleanMeta.platform, "iPhone (iOS)");
  assert.equal(cleanMeta.detail, "Failed for z***h@school.ru");
  assert.match(humanError("FORBIDDEN_DEVELOPER_ROLE"), /разработчик/);
});

test("определение встроенного браузера мессенджеров на iPhone/iPad (Telegram/WhatsApp)", () => {
  const iosSafari =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const iosTelegram =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 Telegram/11.2";
  const iosGenericWebView =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354";
  const androidChrome =
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36";

  assert.equal(detectIosInAppBrowser(iosSafari, false), null);
  assert.equal(detectIosInAppBrowser(iosTelegram, false), "Telegram");
  assert.equal(detectIosInAppBrowser(iosGenericWebView, false), "встроенный браузер");
  assert.equal(detectIosInAppBrowser(iosGenericWebView, true), null);
  assert.equal(detectIosInAppBrowser(androidChrome, false), null);
});

test("CSS специфичность: базовые стили input/button имеют специфичность (0,0,1), побеждают Preflight и уступают pl-10/pr-11", () => {
  const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
  assert.match(css, /input:where\(\s*\[type="text"\][\s\S]*\[type="email"\][\s\S]*\[type="password"\][\s\S]*\[type="url"\]/);
  assert.match(css, /button:where\(\.primary\)/);
  assert.match(css, /button:where\(\.secondary\)/);
  assert.match(css, /button:where\(:hover:not\(:disabled\)\)/);
  assert.doesNotMatch(css, /:where\(\s*input\[type=/);
  assert.match(css, /font-size:\s*16px/);
  assert.match(css, /prefers-reduced-motion/);
});

test("защита CSV/Excel от инъекции формул и очистка WebAuthn-полей в телеметрии", () => {
  assert.equal(sanitizeSpreadsheetCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(sanitizeSpreadsheetCell("+SUM(A1:A5)"), "'+SUM(A1:A5)");
  assert.equal(sanitizeSpreadsheetCell("-2+3"), "'-2+3");
  assert.equal(sanitizeSpreadsheetCell("@IMPORTXML()"), "'@IMPORTXML()");
  assert.equal(sanitizeSpreadsheetCell("  =HYPERLINK(\"http://x\")"), "'  =HYPERLINK(\"http://x\")");
  assert.equal(sanitizeSpreadsheetCell("Иванова Мария Петровна"), "Иванова Мария Петровна");
  assert.equal(sanitizeSpreadsheetCell("ivanova@school.local"), "ivanova@school.local");

  const scrubbed = sanitizeTelemetryMetadata({
    signature: "sig-bytes",
    attestation_object: "att-bytes",
    authenticator_data: "auth-bytes",
    client_data_json: "client-json",
    public_key_spki: "spki-key",
    challenge: "chal-token",
    credential_id: "cred-123",
    items: ["user@school.ru", { token: "hidden", ok: true }],
  });
  assert.equal("signature" in scrubbed, false);
  assert.equal("attestation_object" in scrubbed, false);
  assert.equal("public_key_spki" in scrubbed, false);
  assert.equal("challenge" in scrubbed, false);
  assert.equal("credential_id" in scrubbed, false);
  assert.deepEqual(scrubbed.items, ["u***r@school.ru", { ok: true }]);
});
