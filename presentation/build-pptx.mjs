import pptxgen from "pptxgenjs";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 inches
pres.title = "ClassCheck — Школьный Табель";
pres.subject = "Умный учёт рабочего времени учителей и персонала";
pres.author = "ClassCheck";

const FONT_HEAD = "Calibri";
const FONT_BODY = "Calibri";

// Цветовая палитра (Academic Navy + Editorial Crisp White), без '#'
const C = {
  navyDeep: "030816",
  navyCard: "0B1428",
  navyCardAlt: "061022",
  navyElev: "111C34",
  navyBorder: "1E293B",
  lightBg: "F8FAFC",
  white: "FFFFFF",
  slate100: "F1F5F9",
  slate200: "E2E8F0",
  slate400: "94A3B8",
  slate600: "475569",
  slate700: "334155",
  ink: "0F172A",
  blueDark: "1E3A8A",
  blue: "2563EB",
  blueSoft: "93C5FD",
  sky: "38BDF8",
  emeraldDark: "064E3B",
  emerald: "059669",
  emeraldSoft: "34D399",
  emeraldTint: "ECFDF5",
  amber: "D97706",
  amberSoft: "FBBF24",
  amberTint: "FEF3C7",
  red: "DC2626",
  redSoft: "F87171",
  redTint: "FEE2E2",
  violet: "6D28D9",
  violetTint: "EDE9FE",
  blueTint: "EFF6FF",
};

const mkShadowDark = () => ({
  type: "outer",
  blur: 14,
  offset: 4,
  angle: 90,
  color: "000000",
  opacity: 0.35,
});

const mkShadowLight = () => ({
  type: "outer",
  blur: 12,
  offset: 3,
  angle: 90,
  color: "0F172A",
  opacity: 0.08,
});

function addTopBar(slide, isDark, kicker, num) {
  slide.background = { color: isDark ? C.navyDeep : C.lightBg };

  // Мягкий фон-овал вверху справа (без резких границ)
  slide.addShape(pres.ShapeType.ellipse, {
    x: 8.8,
    y: -2.2,
    w: 6.2,
    h: 4.8,
    fill: { color: C.blue, transparency: isDark ? 86 : 93 },
    line: { type: "none" },
  });

  // Kicker pill
  slide.addShape(pres.ShapeType.roundRect, {
    x: 0.65,
    y: 0.42,
    w: 3.1,
    h: 0.34,
    rectRadius: 0.17,
    fill: { color: isDark ? "0F2547" : C.blueTint },
    line: { color: isDark ? C.blue : "BFDBFE", pt: 1 },
  });
  slide.addText(kicker.toUpperCase(), {
    x: 0.72,
    y: 0.44,
    w: 2.96,
    h: 0.3,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10,
    bold: true,
    charSpacing: 1.4,
    color: isDark ? C.blueSoft : "1D4ED8",
    align: "center",
    valign: "middle",
  });

  // Brand tag top-right
  slide.addText("ClassCheck · Школьный Табель", {
    x: 9.2,
    y: 0.44,
    w: 3.48,
    h: 0.3,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 11,
    bold: true,
    color: isDark ? "CBD5E1" : C.slate700,
    align: "right",
    valign: "middle",
  });

  // Footer
  slide.addText("classcheck-school.netlify.app", {
    x: 0.65,
    y: 6.95,
    w: 6.0,
    h: 0.28,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10,
    color: C.slate400,
  });
  slide.addText(`${String(num).padStart(2, "0")} / 10`, {
    x: 11.4,
    y: 6.95,
    w: 1.28,
    h: 0.28,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10,
    bold: true,
    color: C.slate400,
    align: "right",
  });
}

function addSlideHeading(slide, isDark, title, subtitle) {
  slide.addText(title, {
    x: 0.65,
    y: 0.96,
    w: 12.0,
    h: 0.62,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 34,
    bold: true,
    color: isDark ? C.white : C.ink,
  });
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.65,
      y: 1.6,
      w: 11.4,
      h: 0.42,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 15,
      color: isDark ? C.slate400 : C.slate600,
    });
  }
}

// =========================================================================
// СЛАЙД 1: ТИТУЛЬНЫЙ (DARK)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, true, "Академическая система", 1);

  s.addText(
    [
      { text: "Умный учёт времени\n", options: { color: C.white } },
      { text: "учителей и персонала", options: { color: C.sky } },
    ],
    {
      x: 0.65,
      y: 1.45,
      w: 6.3,
      h: 1.65,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 42,
      bold: true,
      lineSpacing: 46,
    },
  );

  s.addText(
    "Контроль посещаемости по спутниковым границам школы и биометрии смартфона (Face ID / отпечаток) — без покупки турникетов, проводов и бумажных журналов.",
    {
      x: 0.65,
      y: 3.3,
      w: 6.1,
      h: 1.1,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 16,
      color: "CBD5E1",
      lineSpacing: 22,
    },
  );

  const heroPills = [
    { label: "Геозона 4 / 5 / N углов", x: 0.65, w: 2.35 },
    { label: "Face ID и Отпечаток", x: 3.12, w: 2.1 },
    { label: "Табель в Excel", x: 5.34, w: 1.65 },
  ];
  heroPills.forEach((p) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: p.x,
      y: 4.72,
      w: p.w,
      h: 0.48,
      rectRadius: 0.12,
      fill: { color: "0F1D3A" },
      line: { color: C.blue, pt: 1 },
    });
    s.addText(p.label, {
      x: p.x + 0.08,
      y: 4.74,
      w: p.w - 0.16,
      h: 0.44,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 12,
      bold: true,
      color: "E2E8F0",
      align: "center",
      valign: "middle",
    });
  });

  // Правая карточка живого монитора
  s.addShape(pres.ShapeType.roundRect, {
    x: 7.25,
    y: 1.15,
    w: 5.45,
    h: 5.35,
    rectRadius: 0.2,
    fill: { color: C.navyCard },
    line: { color: "1E3A8A", pt: 1.2 },
    shadow: mkShadowDark(),
  });
  s.addText("ЖИВОЙ МОНИТОР • ШКОЛА № 14", {
    x: 7.55,
    y: 1.42,
    w: 3.4,
    h: 0.25,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10,
    bold: true,
    charSpacing: 1.2,
    color: C.sky,
  });
  s.addShape(pres.ShapeType.roundRect, {
    x: 11.15,
    y: 1.38,
    w: 1.25,
    h: 0.3,
    rectRadius: 0.15,
    fill: { color: C.emeraldDark },
    line: { color: C.emeraldSoft, pt: 1 },
  });
  s.addText("REALTIME", {
    x: 11.15,
    y: 1.4,
    w: 1.25,
    h: 0.26,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10,
    bold: true,
    color: C.emeraldSoft,
    align: "center",
    valign: "middle",
  });

  s.addText("Сегодня на смене • с 08:30", {
    x: 7.55,
    y: 1.72,
    w: 4.5,
    h: 0.38,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.white,
  });

  const miniStats = [
    { lbl: "В школе", val: "48 / 50", col: C.emeraldSoft, x: 7.55 },
    { lbl: "Опоздали", val: "2", col: C.amberSoft, x: 9.25 },
    { lbl: "Площадь", val: "23 779 м²", col: C.sky, x: 10.95 },
  ];
  miniStats.forEach((m) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: m.x,
      y: 2.24,
      w: 1.55,
      h: 0.96,
      rectRadius: 0.12,
      fill: { color: C.navyCardAlt },
      line: { color: C.navyBorder, pt: 1 },
    });
    s.addText(m.lbl, {
      x: m.x + 0.12,
      y: 2.34,
      w: 1.31,
      h: 0.22,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 10.5,
      color: C.slate400,
    });
    s.addText(m.val, {
      x: m.x + 0.12,
      y: 2.62,
      w: 1.31,
      h: 0.44,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 21,
      bold: true,
      color: m.col,
    });
  });

  const sampleStaff = [
    { name: "Иванова Мария Петровна", meta: "iPhone Face ID • 14 м", badge: "08:08 • В школе", ok: true, y: 3.45 },
    { name: "Ахметова Динара Сериковна", meta: "Завуч • WebAuthn ключ", badge: "08:12 • В школе", ok: true, y: 4.42 },
    { name: "Петров Алексей Сергеевич", meta: "Android APK • Отпечаток", badge: "08:42 • Опоздал", ok: false, y: 5.39 },
  ];
  sampleStaff.forEach((st) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: 7.55,
      y: st.y,
      w: 4.95,
      h: 0.82,
      rectRadius: 0.12,
      fill: { color: C.navyCardAlt },
      line: { color: st.ok ? "065F46" : C.navyBorder, pt: 1 },
    });
    s.addText(st.name, {
      x: 7.75,
      y: st.y + 0.13,
      w: 3.0,
      h: 0.28,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      bold: true,
      color: C.white,
    });
    s.addText(st.meta, {
      x: 7.75,
      y: st.y + 0.43,
      w: 3.0,
      h: 0.24,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 11,
      color: C.slate400,
    });
    s.addShape(pres.ShapeType.roundRect, {
      x: 10.72,
      y: st.y + 0.22,
      w: 1.6,
      h: 0.36,
      rectRadius: 0.18,
      fill: { color: st.ok ? C.emeraldDark : "78350F" },
    });
    s.addText(st.badge, {
      x: 10.75,
      y: st.y + 0.24,
      w: 1.54,
      h: 0.32,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 10.5,
      bold: true,
      color: st.ok ? C.emeraldSoft : C.amberSoft,
      align: "center",
      valign: "middle",
    });
  });

  s.addNotes(
    "Представьте продукт: ClassCheck — это электронный табель и контроль посещаемости учителей по спутниковым границам школы и Face ID / отпечатку пальца. Никаких турникетов и дорогих карт доступа — всё работает на смартфонах, которые уже есть у педагогов.",
  );
}

// =========================================================================
// СЛАЙД 2: ПРОБЛЕМА СЕГОДНЯ (LIGHT)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, false, "Проблематика", 2);
  addSlideHeading(
    s,
    false,
    "Почему бумажный журнал больше не работает",
    "Ежемесячный сбор подписей и ручной перенос данных создают ошибки и тратят время администрации.",
  );

  // Левая большая стат-карточка
  s.addShape(pres.ShapeType.roundRect, {
    x: 0.65,
    y: 2.25,
    w: 4.55,
    h: 4.45,
    rectRadius: 0.2,
    fill: { color: C.blueDark },
    shadow: mkShadowLight(),
  });
  s.addText("СКРЫТЫЕ ПОТЕРИ АДМИНИСТРАЦИИ", {
    x: 0.98,
    y: 2.6,
    w: 3.9,
    h: 0.28,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10.5,
    bold: true,
    charSpacing: 1.2,
    color: C.blueSoft,
  });
  s.addText("до 6 ч", {
    x: 0.98,
    y: 3.25,
    w: 3.9,
    h: 1.0,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 64,
    bold: true,
    color: C.sky,
  });
  s.addText("каждый месяц", {
    x: 0.98,
    y: 4.25,
    w: 3.9,
    h: 0.42,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 22,
    bold: true,
    color: C.white,
  });
  s.addText(
    "тратит завуч на расшифровку почерка, поиск пропущенных подписей и ручной расчёт табеля для бухгалтерии.",
    {
      x: 0.98,
      y: 5.05,
      w: 3.9,
      h: 1.25,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 15,
      color: "CBD5E1",
      lineSpacing: 21,
    },
  );

  // Правые 3 карточки болей
  const pains = [
    {
      title: "Фиктивные отметки «задним числом»",
      desc: "В бумажном журнале легко расписаться за коллегу или поставить ровное время «08:25» после фактического опоздания.",
      badgeBg: C.redTint,
      badgeCol: C.red,
      badgeTxt: "!",
      y: 2.25,
    },
    {
      title: "Дорогие турникеты и потерянные карточки",
      desc: "Оборудование СКУД стоит сотни тысяч рублей, требует монтажа на входе, а пропуска постоянно забывают дома.",
      badgeBg: C.amberTint,
      badgeCol: C.amber,
      badgeTxt: "₽",
      y: 3.8,
    },
    {
      title: "Разные телефоны у педагогов (iPhone / Android)",
      desc: "Обычные приложения трудно поставить на iPhone без App Store, а простые чекины часто не защищены от подмены GPS.",
      badgeBg: C.blueTint,
      badgeCol: C.blue,
      badgeTxt: "OS",
      y: 5.35,
    },
  ];
  pains.forEach((p) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: 5.55,
      y: p.y,
      w: 7.13,
      h: 1.35,
      rectRadius: 0.16,
      fill: { color: C.white },
      line: { color: C.slate200, pt: 1 },
      shadow: mkShadowLight(),
    });
    s.addShape(pres.ShapeType.roundRect, {
      x: 5.82,
      y: p.y + 0.34,
      w: 0.66,
      h: 0.66,
      rectRadius: 0.14,
      fill: { color: p.badgeBg },
    });
    s.addText(p.badgeTxt, {
      x: 5.82,
      y: p.y + 0.34,
      w: 0.66,
      h: 0.66,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 20,
      bold: true,
      color: p.badgeCol,
      align: "center",
      valign: "middle",
    });
    s.addText(p.title, {
      x: 6.72,
      y: p.y + 0.22,
      w: 5.7,
      h: 0.34,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 18,
      bold: true,
      color: C.ink,
    });
    s.addText(p.desc, {
      x: 6.72,
      y: p.y + 0.6,
      w: 5.7,
      h: 0.6,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 14,
      color: C.slate600,
      lineSpacing: 19,
    });
  });

  s.addNotes(
    "Сфокусируйтесь на трёх болях школы: фиктивные отметки на бумаге, высокая стоимость турникетов и разный парк телефонов у учителей. Эти проблемы решаются одним веб-инструментом.",
  );
}

// =========================================================================
// СЛАЙД 3: КАК ЭТО РАБОТАЕТ ЗА 2 СЕКУНДЫ (DARK)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, true, "Процесс отметки", 3);
  addSlideHeading(
    s,
    true,
    "Отметка за 2 секунды — прямо со смартфона",
    "Три автоматических проверки заменяют физический турникет и исключают человеческий фактор.",
  );

  const steps = [
    {
      num: "01",
      title: "Контроль геозоны",
      desc: "Учитель подходит к школе. Система проверяет точные координаты GPS внутри нарисованного контура школы (4/5/N углов) и блокирует подмену Mock GPS.",
      pill: "✓ На территории • ±8 м",
      numCol: C.sky,
      pillBg: C.navyCardAlt,
      pillBorder: C.blue,
      pillCol: "7DD3FC",
      x: 0.65,
    },
    {
      num: "02",
      title: "Face ID или отпечаток",
      desc: "Подтверждение личности через биометрию самого телефона (Face ID / Touch ID на iPhone или сканер на Android). Нельзя отметиться за коллегу.",
      pill: "✓ Ключ WebAuthn на устройстве",
      numCol: C.blueSoft,
      pillBg: C.navyCardAlt,
      pillBorder: C.blue,
      pillCol: C.blueSoft,
      x: 4.82,
    },
    {
      num: "03",
      title: "Мгновенно в табель",
      desc: "Время фиксируется по серверным часам школы (например, Asia/Tashkent), попадает на экран завуча в реальном времени и в отчёт Excel.",
      pill: "✓ Статус обновлён онлайн",
      numCol: C.emeraldSoft,
      pillBg: C.emeraldDark,
      pillBorder: C.emeraldSoft,
      pillCol: "6EE7B7",
      x: 8.99,
    },
  ];

  steps.forEach((st) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: st.x,
      y: 2.35,
      w: 3.69,
      h: 4.3,
      rectRadius: 0.2,
      fill: { color: C.navyCard },
      line: { color: C.navyBorder, pt: 1 },
      shadow: mkShadowDark(),
    });
    s.addText(st.num, {
      x: st.x + 0.3,
      y: 2.62,
      w: 1.5,
      h: 0.68,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 42,
      bold: true,
      color: st.numCol,
    });
    s.addText(st.title, {
      x: st.x + 0.3,
      y: 3.42,
      w: 3.09,
      h: 0.42,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 22,
      bold: true,
      color: C.white,
    });
    s.addText(st.desc, {
      x: st.x + 0.3,
      y: 3.96,
      w: 3.09,
      h: 1.7,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 14.5,
      color: C.slate400,
      lineSpacing: 21,
    });
    s.addShape(pres.ShapeType.roundRect, {
      x: st.x + 0.3,
      y: 5.88,
      w: 3.09,
      h: 0.48,
      rectRadius: 0.12,
      fill: { color: st.pillBg },
      line: { color: st.pillBorder, pt: 1 },
    });
    s.addText(st.pill, {
      x: st.x + 0.38,
      y: 5.9,
      w: 2.93,
      h: 0.44,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 12.5,
      bold: true,
      color: st.pillCol,
      align: "center",
      valign: "middle",
    });
  });

  s.addNotes(
    "Объясните простой путь учителя утром: подошёл к воротам школы -> нажал «Пришел на работу» -> подтвердил Face ID -> всё, время зафиксировано сервером за 2 секунды.",
  );
}

// =========================================================================
// СЛАЙД 4: СПУТНИКОВАЯ ГЕОЗОНА 4/5 УГЛОВ (LIGHT)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, false, "Спутниковая точность", 4);
  addSlideHeading(
    s,
    false,
    "Точные границы школы — 4, 5 или N углов",
    "Отметьте реальный контур двора и зданий по спутниковому снимку, не захватывая чужие дворы и дороги.",
  );

  // Левая карточка с векторной схемой кампуса и полигоном
  s.addShape(pres.ShapeType.roundRect, {
    x: 0.65,
    y: 2.25,
    w: 6.7,
    h: 4.45,
    rectRadius: 0.2,
    fill: { color: C.navyCard },
    line: { color: "1E3A8A", pt: 1.2 },
    shadow: mkShadowLight(),
  });
  s.addText("ИНТЕРАКТИВНАЯ КАРТА ТЕРРИТОРИИ • ШКОЛА № 14", {
    x: 0.92,
    y: 2.48,
    w: 4.3,
    h: 0.3,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 11,
    bold: true,
    color: C.sky,
  });
  s.addShape(pres.ShapeType.roundRect, {
    x: 5.38,
    y: 2.45,
    w: 1.72,
    h: 0.34,
    rectRadius: 0.17,
    fill: { color: C.emeraldDark },
    line: { color: C.emeraldSoft, pt: 1 },
  });
  s.addText("5 точек • ~23 779 м²", {
    x: 5.4,
    y: 2.46,
    w: 1.68,
    h: 0.32,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10.5,
    bold: true,
    color: C.emeraldSoft,
    align: "center",
    valign: "middle",
  });

  // Поле карты
  s.addShape(pres.ShapeType.roundRect, {
    x: 0.92,
    y: 2.92,
    w: 6.16,
    h: 3.52,
    rectRadius: 0.14,
    fill: { color: "13241D" },
    line: { color: "2D443B", pt: 1.2 },
  });
  // Школьный двор и главный корпус внутри
  s.addShape(pres.ShapeType.roundRect, {
    x: 2.95,
    y: 3.68,
    w: 2.1,
    h: 1.8,
    rectRadius: 0.08,
    fill: { color: "1F2D27" },
    line: { color: C.blue, pt: 2 },
  });
  s.addShape(pres.ShapeType.rect, {
    x: 3.2,
    y: 3.92,
    w: 1.55,
    h: 0.42,
    fill: { color: "475569" },
    line: { color: "94A3B8", pt: 1 },
  });
  s.addShape(pres.ShapeType.rect, {
    x: 4.18,
    y: 4.62,
    w: 0.72,
    h: 0.7,
    fill: { color: "1E4635" },
    line: { color: C.emeraldSoft, pt: 1 },
  });
  s.addText("Главный корпус\nи спортплощадка", {
    x: 3.0,
    y: 5.56,
    w: 2.0,
    h: 0.44,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10,
    bold: true,
    color: "CBD5E1",
    align: "center",
  });

  // 5 вершин геозоны
  const verts = [
    { n: "1", x: 3.82, y: 3.1 },
    { n: "2", x: 2.15, y: 4.18 },
    { n: "3", x: 2.65, y: 5.75 },
    { n: "4", x: 5.05, y: 5.75 },
    { n: "5", x: 5.55, y: 4.18 },
  ];
  verts.forEach((v) => {
    s.addShape(pres.ShapeType.ellipse, {
      x: v.x,
      y: v.y,
      w: 0.34,
      h: 0.34,
      fill: { color: C.blue },
      line: { color: C.white, pt: 1.5 },
    });
    s.addText(v.n, {
      x: v.x,
      y: v.y,
      w: 0.34,
      h: 0.34,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 11,
      bold: true,
      color: C.white,
      align: "center",
      valign: "middle",
    });
  });

  // Правые 3 преимущества
  const geoCards = [
    {
      kicker: "ESRI SATELLITE • ГИБРИД",
      title: "4 слоя карты и шаблоны углов",
      desc: "Заготовки 4-угольника и 5-угольника, масштаб ползунком от центра и перетаскивание каждой точки.",
      col: C.blue,
      y: 2.25,
    },
    {
      kicker: "СЕРВЕРНЫЙ RAY-CASTING",
      title: "Точная проверка внутри многоугольника",
      desc: "Сервер математически проверяет нахождение внутри контура — работает для участков любой формы.",
      col: C.emerald,
      y: 3.8,
    },
    {
      kicker: "ANTI-SPOOFING ЗАЩИТА",
      title: "Блокировка Mock GPS и спуфинга",
      desc: "Тройной замер координат и проверка фейковых приложений геолокации на уровне Android и веба.",
      col: C.violet,
      y: 5.35,
    },
  ];
  geoCards.forEach((g) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: 7.65,
      y: g.y,
      w: 5.03,
      h: 1.35,
      rectRadius: 0.16,
      fill: { color: C.white },
      line: { color: C.slate200, pt: 1 },
      shadow: mkShadowLight(),
    });
    s.addText(g.kicker, {
      x: 7.9,
      y: g.y + 0.16,
      w: 4.5,
      h: 0.22,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 10,
      bold: true,
      charSpacing: 1.1,
      color: g.col,
    });
    s.addText(g.title, {
      x: 7.9,
      y: g.y + 0.4,
      w: 4.5,
      h: 0.3,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 16.5,
      bold: true,
      color: C.ink,
    });
    s.addText(g.desc, {
      x: 7.9,
      y: g.y + 0.74,
      w: 4.5,
      h: 0.5,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.slate600,
    });
  });

  s.addNotes(
    "Покажите гибкость геозоны: обычный круг не всегда удобен, если рядом жилой дом или дорога. В ClassCheck завуч ставит 4 или 5 точек прямо по спутниковому снимку территории школы.",
  );
}

// =========================================================================
// СЛАЙД 5: ЖИВОЙ МОНИТОР ПРИСУТСТВИЯ (DARK)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, true, "Панель завуча и директора", 5);
  addSlideHeading(
    s,
    true,
    "Вся школа на одном экране в реальном времени",
    "Автообновление статусов без перезагрузки страницы, поиск по ФИО и журнал изменений.",
  );

  // Внешняя панель
  s.addShape(pres.ShapeType.roundRect, {
    x: 0.65,
    y: 2.22,
    w: 12.03,
    h: 4.48,
    rectRadius: 0.18,
    fill: { color: C.navyCard },
    line: { color: "1E3A8A", pt: 1.2 },
    shadow: mkShadowDark(),
  });

  // 5 KPI карточек
  const kpis = [
    { lbl: "Всего активных", val: "6", col: C.white, border: C.navyBorder, x: 0.9 },
    { lbl: "В школе", val: "4", col: C.emeraldSoft, border: C.emeraldSoft, x: 3.24 },
    { lbl: "Опоздал", val: "1", col: C.amberSoft, border: C.navyBorder, x: 5.58 },
    { lbl: "Отсутствует", val: "0", col: C.redSoft, border: C.navyBorder, x: 7.92 },
    { lbl: "Завершил смену", val: "1", col: "CBD5E1", border: C.navyBorder, x: 10.26 },
  ];
  kpis.forEach((k) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: k.x,
      y: 2.45,
      w: 2.16,
      h: 0.88,
      rectRadius: 0.12,
      fill: { color: C.navyCardAlt },
      line: { color: k.border, pt: 1 },
    });
    s.addText(k.lbl, {
      x: k.x + 0.14,
      y: 2.54,
      w: 1.88,
      h: 0.24,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 11,
      color: C.slate400,
    });
    s.addText(k.val, {
      x: k.x + 0.14,
      y: 2.82,
      w: 1.88,
      h: 0.42,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 24,
      bold: true,
      color: k.col,
    });
  });

  // Нативная таблица присутствия
  const rows = [
    [
      { text: "СОТРУДНИК", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 11 } },
      { text: "РОЛЬ", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 11 } },
      { text: "СТАТУС", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 11 } },
      { text: "ПЕРВЫЙ ПРИХОД", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 11 } },
      { text: "ПОСЛЕДНИЙ УХОД", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 11 } },
    ],
    [
      { text: "Иванова Мария Петровна", options: { bold: true, color: C.white } },
      { text: "Учитель", options: { color: "CBD5E1" } },
      { text: "✓ В школе", options: { bold: true, color: C.emeraldSoft } },
      { text: "08:08", options: { color: C.white } },
      { text: "—", options: { color: C.slate400 } },
    ],
    [
      { text: "Ахметова Динара Сериковна", options: { bold: true, color: C.white } },
      { text: "Завуч", options: { color: "CBD5E1" } },
      { text: "✓ В школе", options: { bold: true, color: C.emeraldSoft } },
      { text: "08:12", options: { color: C.white } },
      { text: "—", options: { color: C.slate400 } },
    ],
    [
      { text: "Петров Алексей Сергеевич", options: { bold: true, color: C.white } },
      { text: "Учитель", options: { color: "CBD5E1" } },
      { text: "◷ Опоздал", options: { bold: true, color: C.amberSoft } },
      { text: "08:42", options: { color: C.white } },
      { text: "—", options: { color: C.slate400 } },
    ],
    [
      { text: "Сидоров Дмитрий Иванович", options: { bold: true, color: C.white } },
      { text: "Учитель", options: { color: "CBD5E1" } },
      { text: "✓ Завершил смену", options: { bold: true, color: "CBD5E1" } },
      { text: "08:05", options: { color: C.white } },
      { text: "12:10", options: { color: C.white } },
    ],
    [
      { text: "Волкова Ольга Андреевна", options: { bold: true, color: C.white } },
      { text: "Учитель", options: { color: "CBD5E1" } },
      { text: "✓ В школе (Live)", options: { bold: true, color: C.emeraldSoft } },
      { text: "08:08", options: { bold: true, color: C.emeraldSoft } },
      { text: "—", options: { color: C.slate400 } },
    ],
  ];

  s.addTable(rows, {
    x: 0.9,
    y: 3.55,
    w: 11.53,
    colW: [3.8, 1.8, 2.33, 1.8, 1.8],
    rowH: [0.42, 0.5, 0.5, 0.5, 0.5, 0.5],
    fontFace: FONT_BODY,
    fontSize: 13.5,
    fill: { color: C.navyCardAlt },
    border: { type: "solid", color: C.navyBorder, pt: 0.8 },
    valign: "middle",
  });

  s.addNotes(
    "Директору или завучу больше не нужно обзванивать этажи: прямо на главном мониторе сразу видно, кто в школе, кто опоздал после порога смены (08:30), а кто уже завершил работу.",
  );
}

// =========================================================================
// СЛАЙД 6: ВСЕ ПЛАТФОРМЫ (LIGHT)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, false, "Кроссплатформенность", 6);
  addSlideHeading(
    s,
    false,
    "Работает на каждом устройстве — без App Store",
    "Единая система для учителей с iPhone, Android и компьютеров администрации.",
  );

  const platforms = [
    {
      title: "iPhone и iPad (iOS)",
      badge: "Safari PWA + Face ID",
      badgeBg: C.blueTint,
      badgeCol: C.blue,
      iconBg: C.ink,
      iconTxt: "iOS",
      desc: "Устанавливается за 5 секунд из Safari («Поделиться → На экран Домой») без App Store и кабелей.",
      bullets: [
        "Нативный Face ID / Touch ID (WebAuthn)",
        "Автозаполнение пароля в Связке iCloud",
        "Обновление интерфейса по HTTPS",
      ],
      x: 0.65,
    },
    {
      title: "Android смартфоны",
      badge: "Android APK + Update",
      badgeBg: C.emeraldTint,
      badgeCol: C.emerald,
      iconBg: C.blue,
      iconTxt: "APK",
      desc: "Нативное приложение ClassCheck.apk со скачиванием из личного кабинета и авто-проверкой обновлений.",
      bullets: [
        "Отпечаток пальца, лицо и PIN-код",
        "Высокоточный GPS + блок Mock Location",
        "Уведомление при выходе новой версии APK",
      ],
      x: 4.82,
    },
    {
      title: "Компьютеры (ПК)",
      badge: "Windows · macOS",
      badgeBg: C.slate100,
      badgeCol: C.slate700,
      iconBg: C.blueDark,
      iconTxt: "PC",
      desc: "Полная панель завуча, директора и разработчика — в браузере или как отдельное десктоп-окно.",
      bullets: [
        "Электронный табель за любой месяц",
        "Готовая выгрузка в Excel (.xlsx) в 1 клик",
        "Светлая и тёмная тема Academic Navy",
      ],
      x: 8.99,
    },
  ];

  platforms.forEach((p) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: p.x,
      y: 2.32,
      w: 3.69,
      h: 4.38,
      rectRadius: 0.2,
      fill: { color: C.white },
      line: { color: C.slate200, pt: 1 },
      shadow: mkShadowLight(),
    });
    s.addShape(pres.ShapeType.roundRect, {
      x: p.x + 0.28,
      y: 2.6,
      w: 0.62,
      h: 0.56,
      rectRadius: 0.12,
      fill: { color: p.iconBg },
    });
    s.addText(p.iconTxt, {
      x: p.x + 0.28,
      y: 2.6,
      w: 0.62,
      h: 0.56,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 13,
      bold: true,
      color: C.white,
      align: "center",
      valign: "middle",
    });

    s.addShape(pres.ShapeType.roundRect, {
      x: p.x + 1.56,
      y: 2.7,
      w: 1.85,
      h: 0.34,
      rectRadius: 0.17,
      fill: { color: p.badgeBg },
    });
    s.addText(p.badge, {
      x: p.x + 1.58,
      y: 2.72,
      w: 1.81,
      h: 0.3,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 10.5,
      bold: true,
      color: p.badgeCol,
      align: "center",
      valign: "middle",
    });

    s.addText(p.title, {
      x: p.x + 0.28,
      y: 3.36,
      w: 3.13,
      h: 0.4,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 20,
      bold: true,
      color: C.ink,
    });
    s.addText(p.desc, {
      x: p.x + 0.28,
      y: 3.84,
      w: 3.13,
      h: 0.96,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 14,
      color: C.slate600,
      lineSpacing: 19,
    });

    const bulletItems = p.bullets.map((b, i) => ({
      text: b,
      options: {
        bullet: true,
        breakLine: i < p.bullets.length - 1,
        paraSpaceAfter: 6,
      },
    }));
    s.addText(bulletItems, {
      x: p.x + 0.28,
      y: 4.98,
      w: 3.13,
      h: 1.48,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.slate700,
    });
  });

  s.addNotes(
    "Отдельный плюс для школ — решён вопрос с iPhone: не нужна публикация в App Store, приложение добавляется из Safari за 5 секунд и сразу поддерживает Face ID и iCloud Keychain.",
  );
}

// =========================================================================
// СЛАЙД 7: ЗАПУСК ЗА 5 МИНУТ (DARK)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, true, "Быстрый старт школы", 7);
  addSlideHeading(
    s,
    true,
    "Внедрение за 5 минут — без ручного ввода",
    "Загрузите список педагогов из Excel, Word или Google Таблиц — система сама создаст логины и пароли.",
  );

  // Левая карточка: Массовый импорт
  s.addShape(pres.ShapeType.roundRect, {
    x: 0.65,
    y: 2.25,
    w: 7.05,
    h: 4.42,
    rectRadius: 0.18,
    fill: { color: C.navyCard },
    line: { color: C.navyBorder, pt: 1 },
    shadow: mkShadowDark(),
  });
  s.addText("МАССОВЫЙ ИМПОРТ • EXCEL · WORD · SHEETS", {
    x: 0.95,
    y: 2.5,
    w: 5.5,
    h: 0.26,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10.5,
    bold: true,
    charSpacing: 1.1,
    color: C.sky,
  });
  s.addText("Авто-генерация логинов и выгрузка в .xlsx", {
    x: 0.95,
    y: 2.8,
    w: 6.4,
    h: 0.38,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.white,
  });

  const importRows = [
    [
      { text: "ФИО СОТРУДНИКА", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 10.5 } },
      { text: "АВТО-EMAIL", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 10.5 } },
      { text: "ПАРОЛЬ (.XLSX)", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 10.5 } },
    ],
    [
      { text: "Иванова Мария П.", options: { bold: true, color: C.white } },
      { text: "ivanova@school.local", options: { color: C.blueSoft } },
      { text: "6Vs7DjbZJ9", options: { bold: true, color: C.emeraldSoft, fontFace: "Courier New" } },
    ],
    [
      { text: "Петров Алексей С.", options: { bold: true, color: C.white } },
      { text: "petrov@school.local", options: { color: C.blueSoft } },
      { text: "CMGUT5BpTh", options: { bold: true, color: C.emeraldSoft, fontFace: "Courier New" } },
    ],
    [
      { text: "Касымова Айгуль Н.", options: { bold: true, color: C.white } },
      { text: "kasymova@school.local", options: { color: C.blueSoft } },
      { text: "9mn6LwxZTq", options: { bold: true, color: C.emeraldSoft, fontFace: "Courier New" } },
    ],
  ];
  s.addTable(importRows, {
    x: 0.95,
    y: 3.36,
    w: 6.45,
    colW: [2.2, 2.45, 1.8],
    rowH: [0.4, 0.56, 0.56, 0.56],
    fontFace: FONT_BODY,
    fontSize: 13.5,
    fill: { color: C.navyCardAlt },
    border: { type: "solid", color: C.navyBorder, pt: 0.8 },
    valign: "middle",
  });

  s.addText("Работает даже со списком из одних имён • Скачивание готовой таблицы паролей для раздачи", {
    x: 0.95,
    y: 5.98,
    w: 6.45,
    h: 0.42,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 13,
    bold: true,
    color: C.blueSoft,
  });

  // Правая карточка: Назначение ролей
  s.addShape(pres.ShapeType.roundRect, {
    x: 7.98,
    y: 2.25,
    w: 4.7,
    h: 4.42,
    rectRadius: 0.18,
    fill: { color: C.navyCard },
    line: { color: C.navyBorder, pt: 1 },
    shadow: mkShadowDark(),
  });
  s.addText("УПРАВЛЕНИЕ ДОСТУПОМ", {
    x: 8.28,
    y: 2.5,
    w: 4.1,
    h: 0.26,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_BODY,
    fontSize: 10.5,
    bold: true,
    charSpacing: 1.1,
    color: C.sky,
  });
  s.addText("Роли и пароли в 1 клик", {
    x: 8.28,
    y: 2.8,
    w: 4.1,
    h: 0.38,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 20,
    bold: true,
    color: C.white,
  });

  const roles = [
    { name: "Учитель / Сотрудник", desc: "Отметка GPS + своя история", tag: "Teacher", border: C.navyBorder, bg: C.navyCardAlt, col: C.white, y: 3.36 },
    { name: "Завуч / Директор", desc: "Табель, карта, импорт и пароли", tag: "Admin", border: C.emeraldSoft, bg: C.emeraldDark, col: C.emeraldSoft, y: 4.46 },
    { name: "Разработчик (/dev)", desc: "Телеметрия, APK и диагностика", tag: "Developer", border: "7C3AED", bg: C.navyCardAlt, col: "C4B5FD", y: 5.56 },
  ];
  roles.forEach((r) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: 8.28,
      y: r.y,
      w: 4.1,
      h: 0.92,
      rectRadius: 0.12,
      fill: { color: r.bg },
      line: { color: r.border, pt: 1 },
    });
    s.addText(r.name, {
      x: 8.46,
      y: r.y + 0.16,
      w: 2.65,
      h: 0.3,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 15.5,
      bold: true,
      color: C.white,
    });
    s.addText(r.desc, {
      x: 8.46,
      y: r.y + 0.48,
      w: 2.7,
      h: 0.28,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 12,
      color: "CBD5E1",
    });
    s.addText(r.tag, {
      x: 11.2,
      y: r.y + 0.28,
      w: 1.02,
      h: 0.34,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 11.5,
      bold: true,
      color: r.col,
      align: "right",
      valign: "middle",
    });
  });

  s.addNotes(
    "Сделайте акцент на скорости внедрения: если в школе 60 учителей, не нужно заводить аккаунты вручную. Вставляете список ФИО — система сама генерирует логины и пароли и выгружает таблицу для раздачи.",
  );
}

// =========================================================================
// СЛАЙД 8: БЕЗОПАСНОСТЬ И ЗАЩИТА ПДН (LIGHT)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, false, "Надёжность и приватность", 8);
  addSlideHeading(
    s,
    false,
    "Архитектура и защита персональных данных",
    "Безопасность на уровне сервера, базы данных и клиентских устройств.",
  );

  const secCards = [
    {
      title: "Серверное время и аудит",
      desc: "Время отметки задаётся сервером базы данных — перевод часов на смартфоне не работает. Все ручные правки администратора логируются.",
      badge: "TIME",
      badgeBg: C.blueTint,
      badgeCol: C.blue,
      x: 0.65,
      y: 2.28,
    },
    {
      title: "Биометрия остаётся в телефоне",
      desc: "Стандарты FIDO2 / WebAuthn и Android Keystore хранят отпечаток и лицо в чипе смартфона — на сервер уходит только крипто-подпись.",
      badge: "KEY",
      badgeBg: C.emeraldTint,
      badgeCol: C.emerald,
      x: 6.78,
      y: 2.28,
    },
    {
      title: "Политики RLS и Edge Functions",
      desc: "PostgreSQL Row Level Security гарантирует, что каждый сотрудник видит только свой табель, а админ-действия проверяют JWT и роль.",
      badge: "RLS",
      badgeBg: C.violetTint,
      badgeCol: C.violet,
      x: 0.65,
      y: 4.58,
    },
    {
      title: "Консоль /dev и санитизация ПДн",
      desc: "Автоматическая маскировка email и очистка токенов в диагностике, плюс встроенный мониторинг версий Android APK.",
      badge: "DEV",
      badgeBg: C.slate100,
      badgeCol: C.ink,
      x: 6.78,
      y: 4.58,
    },
  ];

  secCards.forEach((c) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: c.x,
      y: c.y,
      w: 5.9,
      h: 2.08,
      rectRadius: 0.18,
      fill: { color: C.white },
      line: { color: C.slate200, pt: 1 },
      shadow: mkShadowLight(),
    });
    s.addShape(pres.ShapeType.roundRect, {
      x: c.x + 0.3,
      y: c.y + 0.28,
      w: 0.66,
      h: 0.44,
      rectRadius: 0.1,
      fill: { color: c.badgeBg },
    });
    s.addText(c.badge, {
      x: c.x + 0.3,
      y: c.y + 0.28,
      w: 0.66,
      h: 0.44,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 11.5,
      bold: true,
      color: c.badgeCol,
      align: "center",
      valign: "middle",
    });
    s.addText(c.title, {
      x: c.x + 1.12,
      y: c.y + 0.31,
      w: 4.45,
      h: 0.38,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 18.5,
      bold: true,
      color: C.ink,
    });
    s.addText(c.desc, {
      x: c.x + 0.3,
      y: c.y + 0.9,
      w: 5.3,
      h: 0.96,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 14,
      color: C.slate600,
      lineSpacing: 20,
    });
  });

  s.addNotes(
    "Важный аргумент для учителей, которые боятся за персональные данные: мы не храним фотографии лиц или слепки отпечатков на сервере — телефон проверяет их локально через WebAuthn/FIDO2.",
  );
}

// =========================================================================
// СЛАЙД 9: СРАВНЕНИЕ «ДО» И «ПОСЛЕ» (DARK)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, true, "Эффект внедрения", 9);
  addSlideHeading(
    s,
    true,
    "Измеримый результат с первого месяца",
    "Сравнение традиционного учёта и платформы ClassCheck.",
  );

  const cmpRows = [
    [
      { text: "ПАРАМЕТР", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 11 } },
      { text: "БУМАЖНЫЙ ЖУРНАЛ / СКУД", options: { bold: true, color: C.slate400, fill: { color: C.navyElev }, fontSize: 11 } },
      { text: "CLASSCHECK · ШКОЛЬНЫЙ ТАБЕЛЬ", options: { bold: true, color: C.emeraldSoft, fill: { color: C.emeraldDark }, fontSize: 11 } },
    ],
    [
      { text: "Запуск", options: { bold: true, color: C.white } },
      { text: "Покупка турникета, карт и монтаж", options: { color: C.slate400 } },
      { text: "0 ₽ на оборудование — всё в телефонах", options: { bold: true, color: "ECFDF5", fill: { color: "063227" } } },
    ],
    [
      { text: "Честность", options: { bold: true, color: C.white } },
      { text: "Подпись за коллегу, передача пропуска", options: { color: C.slate400 } },
      { text: "Face ID / Отпечаток + геозона + анти-Mock GPS", options: { bold: true, color: "ECFDF5", fill: { color: "063227" } } },
    ],
    [
      { text: "Контроль завуча", options: { bold: true, color: C.white } },
      { text: "Сверка вручную раз в день / неделю", options: { color: C.slate400 } },
      { text: "Живой монитор онлайн каждую секунду", options: { bold: true, color: "ECFDF5", fill: { color: "063227" } } },
    ],
    [
      { text: "Табель", options: { bold: true, color: C.white } },
      { text: "4–6 часов ручного переноса в Excel", options: { color: C.slate400 } },
      { text: "Готовый файл .xlsx формируется за 1 клик", options: { bold: true, color: "ECFDF5", fill: { color: "063227" } } },
    ],
  ];

  s.addTable(cmpRows, {
    x: 0.65,
    y: 2.24,
    w: 12.03,
    colW: [2.4, 4.43, 5.2],
    rowH: [0.44, 0.64, 0.64, 0.64, 0.64],
    fontFace: FONT_BODY,
    fontSize: 14,
    fill: { color: C.navyCard },
    border: { type: "solid", color: C.navyBorder, pt: 0.8 },
    valign: "middle",
  });

  const bottomStats = [
    { big: "2 сек", lbl: "на утреннюю отметку учителя", col: C.sky, x: 0.65 },
    { big: "0 ₽", lbl: "затрат на турникеты и карты", col: C.emeraldSoft, x: 4.82 },
    { big: "5 мин", lbl: "полный запуск школы с Excel", col: C.blueSoft, x: 8.99 },
  ];
  bottomStats.forEach((b) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: b.x,
      y: 5.56,
      w: 3.69,
      h: 1.06,
      rectRadius: 0.16,
      fill: { color: C.navyCard },
      line: { color: C.blue, pt: 1 },
    });
    s.addText(b.big, {
      x: b.x + 0.24,
      y: 5.7,
      w: 1.25,
      h: 0.78,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 30,
      bold: true,
      color: b.col,
      valign: "middle",
    });
    s.addText(b.lbl, {
      x: b.x + 1.54,
      y: 5.72,
      w: 1.95,
      h: 0.74,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: "CBD5E1",
      valign: "middle",
    });
  });

  s.addNotes(
    "Подытожьте экономику: школа экономит деньги на СКУД, экономит до 6 часов рабочего времени завуча в месяц и получает точный табель для бухгалтерии.",
  );
}

// =========================================================================
// СЛАЙД 10: ФИНАЛ И ЗАПУСК (DARK CLOSING)
// =========================================================================
{
  const s = pres.addSlide();
  addTopBar(s, true, "Пилотный запуск", 10);

  s.addText("Запустите ClassCheck\nв вашей школе", {
    x: 1.5,
    y: 1.15,
    w: 10.33,
    h: 1.45,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 44,
    bold: true,
    color: C.white,
    align: "center",
    lineSpacing: 48,
  });

  s.addText(
    "Полностью готовая платформа: кабинет завуча, Safari PWA для iPhone и Android APK с автообновлениями.",
    {
      x: 2.2,
      y: 2.75,
      w: 8.93,
      h: 0.65,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 17,
      color: C.slate400,
      align: "center",
    },
  );

  // Белая pill-кнопка CTA
  s.addShape(pres.ShapeType.roundRect, {
    x: 3.7,
    y: 3.65,
    w: 5.93,
    h: 0.78,
    rectRadius: 0.39,
    fill: { color: C.white },
    shadow: mkShadowDark(),
  });
  s.addText("https://classcheck-school.netlify.app →", {
    x: 3.8,
    y: 3.68,
    w: 5.73,
    h: 0.72,
    isTextBox: true,
    margin: 0,
    fontFace: FONT_HEAD,
    fontSize: 19,
    bold: true,
    color: C.ink,
    align: "center",
    valign: "middle",
  });

  const nextSteps = [
    { k: "ШАГ 1 · ГЕОЗОНА", t: "Задайте контур школы", d: "4/5 точек по спутнику и время смены.", col: C.sky, x: 0.65 },
    { k: "ШАГ 2 · ИМПОРТ", t: "Загрузите штат из Excel", d: "Логины и пароли создаются сами.", col: C.blueSoft, x: 4.82 },
    { k: "ШАГ 3 · КОНТРОЛЬ", t: "Смотрите табель онлайн", d: "Первые отметки в тот же день.", col: C.emeraldSoft, x: 8.99 },
  ];
  nextSteps.forEach((n) => {
    s.addShape(pres.ShapeType.roundRect, {
      x: n.x,
      y: 4.92,
      w: 3.69,
      h: 1.56,
      rectRadius: 0.16,
      fill: { color: C.navyCard },
      line: { color: C.navyBorder, pt: 1 },
    });
    s.addText(n.k, {
      x: n.x + 0.25,
      y: 5.14,
      w: 3.19,
      h: 0.26,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 11,
      bold: true,
      color: n.col,
    });
    s.addText(n.t, {
      x: n.x + 0.25,
      y: 5.44,
      w: 3.19,
      h: 0.34,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_HEAD,
      fontSize: 17,
      bold: true,
      color: C.white,
    });
    s.addText(n.d, {
      x: n.x + 0.25,
      y: 5.84,
      w: 3.19,
      h: 0.44,
      isTextBox: true,
      margin: 0,
      fontFace: FONT_BODY,
      fontSize: 13.5,
      color: C.slate400,
    });
  });

  s.addNotes(
    "Предложите клиенту протестировать демо прямо сейчас по ссылке https://classcheck-school.netlify.app или настроить пилот на их школу за 5 минут.",
  );
}

await pres.writeFile({
  fileName:
    "C:\\Users\\DilDa\\.gemini\\antigravity\\scratch\\ClassCheck\\presentation\\ClassCheck-Presentation.pptx",
});
console.log("Successfully built ClassCheck-Presentation.pptx");
