import { Suspense, lazy, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Compass,
  Hexagon,
  Loader2,
  Pentagon,
  Plus,
  Radar,
  RotateCcw,
  Save,
  Square,
  Trash2,
} from "lucide-react";
import { useAuth } from "../auth";
import {
  createRegularPolygon,
  isValidPolygon,
  polygonAreaSqMeters,
  polygonCentroid,
  type LatLng,
} from "../geo";
import { supabase } from "../supabase";
import type { SchoolBranch } from "../types";
import { humanError } from "../utils";

const SchoolGeofenceMap = lazy(() => import("../components/SchoolGeofenceMap"));

const TIMEZONES = [
  "Europe/Kaliningrad",
  "Europe/Moscow",
  "Europe/Samara",
  "Asia/Yekaterinburg",
  "Asia/Omsk",
  "Asia/Krasnoyarsk",
  "Asia/Irkutsk",
  "Asia/Yakutsk",
  "Asia/Vladivostok",
  "Asia/Tashkent",
  "Asia/Almaty",
];

type ActiveZoneTarget = "main" | "new_branch" | string; // string = existing branch.id

export default function SettingsPage() {
  const { school, branches, reloadSchool } = useAuth();
  const s = school!;

  // Which geofence is currently open in the map editor: "main" | branch.id | "new_branch"
  const [target, setTarget] = useState<ActiveZoneTarget>("main");

  // Main school settings
  const [name, setName] = useState(s.name);
  const [checkInFrom, setCheckInFrom] = useState((s.check_in_from || "07:00").slice(0, 5));
  const [workStart, setWorkStart] = useState(s.work_start_time.slice(0, 5));
  const [workEnd, setWorkEnd] = useState((s.work_end_time || "14:00").slice(0, 5));
  const [timezone, setTimezone] = useState(s.timezone);
  const [staffCount, setStaffCount] = useState<number | null>(null);

  // Active geofence editor fields (shared between Main Campus & Branch editor!)
  const [branchName, setBranchName] = useState("");
  const [branchAddress, setBranchAddress] = useState("");
  const [branchActive, setBranchActive] = useState(true);
  const [lat, setLat] = useState(String(s.latitude));
  const [lng, setLng] = useState(String(s.longitude));
  const [radius, setRadius] = useState(s.radius_meters);
  const [zoneMode, setZoneMode] = useState<"polygon" | "circle">(
    isValidPolygon(s.geofence_polygon) ? "polygon" : "circle",
  );
  const [polygon, setPolygon] = useState<LatLng[]>(
    isValidPolygon(s.geofence_polygon)
      ? s.geofence_polygon
      : createRegularPolygon(s.latitude, s.longitude, s.radius_meters, 4),
  );

  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("users")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .then(({ count }) => {
        if (typeof count === "number") setStaffCount(count);
      });
  }, []);

  function selectMain() {
    setTarget("main");
    setError(null);
    setSavedMsg(null);
    setLat(String(s.latitude));
    setLng(String(s.longitude));
    setRadius(s.radius_meters);
    const hasPoly = isValidPolygon(s.geofence_polygon);
    setZoneMode(hasPoly ? "polygon" : "circle");
    setPolygon(
      hasPoly
        ? s.geofence_polygon!
        : createRegularPolygon(s.latitude, s.longitude, s.radius_meters, 4),
    );
  }

  function selectBranch(b: SchoolBranch) {
    setTarget(b.id);
    setError(null);
    setSavedMsg(null);
    setBranchName(b.name);
    setBranchAddress(b.address ?? "");
    setBranchActive(b.is_active);
    setLat(String(b.latitude));
    setLng(String(b.longitude));
    setRadius(b.radius_meters);
    const hasPoly = isValidPolygon(b.geofence_polygon);
    setZoneMode(hasPoly ? "polygon" : "circle");
    setPolygon(
      hasPoly
        ? b.geofence_polygon!
        : createRegularPolygon(b.latitude, b.longitude, b.radius_meters, 4),
    );
  }

  function startNewBranch() {
    setTarget("new_branch");
    setError(null);
    setSavedMsg(null);
    setBranchName(`Филиал №${branches.length + 2}`);
    setBranchAddress("");
    setBranchActive(true);
    const defaultLat = Number((s.latitude + 0.002).toFixed(6));
    const defaultLng = Number((s.longitude + 0.002).toFixed(6));
    setLat(String(defaultLat));
    setLng(String(defaultLng));
    setRadius(120);
    setZoneMode("circle");
    setPolygon(createRegularPolygon(defaultLat, defaultLng, 120, 4));
  }

  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  const mapCenter: [number, number] = [
    Number.isFinite(parsedLat) ? parsedLat : s.latitude,
    Number.isFinite(parsedLng) ? parsedLng : s.longitude,
  ];

  const isMain = target === "main";
  const isNewBranch = target === "new_branch";
  const maxRadius = isMain ? 150 : 400;

  async function saveAll(e?: FormEvent) {
    e?.preventDefault();
    let latitude = Number(lat);
    let longitude = Number(lng);

    if (zoneMode === "polygon") {
      if (polygon.length < 3 || polygon.length > 50 || !isValidPolygon(polygon)) {
        setError("Укажите контур территории минимум из 3 точек (до 50 точек) на карте");
        return;
      }
      const [cLat, cLng] = polygonCentroid(polygon);
      latitude = cLat;
      longitude = cLng;
      setLat(String(cLat));
      setLng(String(cLng));
    } else if (
      Number.isNaN(latitude) ||
      Number.isNaN(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setError("Укажите корректные координаты широты (-90..90) и долготы (-180..180)");
      return;
    }

    setBusy(true);
    setError(null);
    setSavedMsg(null);

    if (isMain) {
      const clampedRadius = Math.max(50, Math.min(150, radius));
      const { error: err } = await supabase
        .from("schools")
        .update({
          name: name.trim(),
          latitude,
          longitude,
          radius_meters: clampedRadius,
          geofence_polygon: zoneMode === "polygon" ? polygon : null,
          check_in_from: checkInFrom,
          work_start_time: workStart,
          work_end_time: workEnd,
          timezone: timezone.trim(),
        })
        .eq("id", s.id);
      setBusy(false);
      if (err) {
        setError(humanError(err));
      } else {
        await reloadSchool();
        setSavedMsg("Настройки основного корпуса и график сохранены");
      }
      return;
    }

    // Create or update Branch
    const cleanBranchName = branchName.trim();
    if (!cleanBranchName) {
      setBusy(false);
      setError("Укажите название филиала");
      return;
    }

    const clampedBranchRadius = Math.max(50, Math.min(400, radius));
    if (isNewBranch) {
      const { data: created, error: err } = await supabase
        .from("school_branches")
        .insert({
          school_id: s.id,
          name: cleanBranchName,
          address: branchAddress.trim() || null,
          latitude,
          longitude,
          radius_meters: clampedBranchRadius,
          geofence_polygon: zoneMode === "polygon" ? polygon : null,
          is_active: branchActive,
        })
        .select("*")
        .single();
      setBusy(false);
      if (err) {
        setError(humanError(err));
      } else {
        await reloadSchool();
        if (created) setTarget((created as SchoolBranch).id);
        setSavedMsg(`Филиал «${cleanBranchName}» добавлен — учителя уже могут отмечаться на его территории`);
      }
    } else {
      const { error: err } = await supabase
        .from("school_branches")
        .update({
          name: cleanBranchName,
          address: branchAddress.trim() || null,
          latitude,
          longitude,
          radius_meters: clampedBranchRadius,
          geofence_polygon: zoneMode === "polygon" ? polygon : null,
          is_active: branchActive,
        })
        .eq("id", target);
      setBusy(false);
      if (err) {
        setError(humanError(err));
      } else {
        await reloadSchool();
        setSavedMsg(`Филиал «${cleanBranchName}» обновлён`);
      }
    }
  }

  async function deleteBranch() {
    if (isMain || isNewBranch) return;
    if (!window.confirm(`Удалить филиал «${branchName}»?`)) return;
    setDeleting(true);
    setError(null);
    setSavedMsg(null);
    const { error: err } = await supabase.from("school_branches").delete().eq("id", target);
    setDeleting(false);
    if (err) {
      setError(humanError(err));
    } else {
      await reloadSchool();
      selectMain();
      setSavedMsg("Филиал удалён");
    }
  }

  function detectHere() {
    if (!navigator.geolocation) {
      setError("Геолокация не поддерживается браузером");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        setLat(String(nextLat));
        setLng(String(nextLng));
        if (zoneMode === "polygon") {
          setPolygon(createRegularPolygon(nextLat, nextLng, radius, Math.max(4, Math.min(polygon.length || 4, 5))));
        }
      },
      (err) => setError(`Не удалось получить координаты: ${err.message}`),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  const polyArea = polygon.length >= 3 ? Math.round(polygonAreaSqMeters(polygon)) : 0;

  return (
    <form className="flex flex-col gap-6" onSubmit={(e) => void saveAll(e)}>
      {/* Hero Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 text-[34px] font-bold leading-tight tracking-[-0.03em] text-white sm:text-[40px]">
            Настройки
          </h1>
          <span className="text-[16px] text-[#DCE5FF]">
            Корпуса и филиалы школы, геозоны и расписание смены
          </span>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="h-12 rounded-[14px] border-0 bg-white px-6 text-[16px] font-semibold text-[#111318] shadow-sm hover:bg-[#F5F7FB]"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {busy
            ? "Сохранение…"
            : isNewBranch
              ? "Создать филиал"
              : isMain
                ? "Сохранить"
                : "Сохранить филиал"}
        </button>
      </section>

      {error && <div className="error">{error}</div>}
      {savedMsg && (
        <div className="success flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left: Корпуса / Филиалы + Интерактивная спутниковая карта */}
        <section className="cg-card flex flex-col gap-4 p-5 lg:col-span-7">
          {/* Branch Selector Strip */}
          <div className="flex flex-col gap-2.5 border-b border-[#EEF0F4] pb-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#5A606C] dark:text-slate-400">
                <Building2 className="h-4 w-4 text-[#2D5BEF]" />
                Корпуса и филиалы ({1 + branches.length})
              </span>
              <button
                type="button"
                onClick={startNewBranch}
                className="sm h-9 rounded-full border-0 bg-[#EEF2FE] px-3.5 text-[13px] font-semibold text-[#2D5BEF] hover:bg-[#E1E8FD] dark:bg-blue-950/60 dark:text-blue-300"
              >
                <Plus className="h-4 w-4" />
                Добавить филиал
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={selectMain}
                className={
                  isMain
                    ? "sm h-9 rounded-full border-0 bg-[#2D5BEF] px-3.5 text-[13px] font-semibold text-white hover:bg-[#1E44C8]"
                    : "sm h-9 rounded-full border border-[#DDE1E8] bg-white px-3.5 text-[13px] font-medium text-[#111318] hover:bg-[#F5F7FB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }
              >
                Основной корпус
              </button>

              {branches.map((b) => {
                const selected = target === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => selectBranch(b)}
                    className={
                      selected
                        ? "sm h-9 rounded-full border-0 bg-[#2D5BEF] px-3.5 text-[13px] font-semibold text-white hover:bg-[#1E44C8]"
                        : "sm h-9 rounded-full border border-[#DDE1E8] bg-white px-3.5 text-[13px] font-medium text-[#111318] hover:bg-[#F5F7FB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    }
                  >
                    <span>{b.name}</span>
                    {!b.is_active && (
                      <span className="ml-1 rounded-full bg-black/15 px-1.5 py-0.5 text-[10px]">выкл</span>
                    )}
                  </button>
                );
              })}

              {isNewBranch && (
                <span className="inline-flex h-9 items-center rounded-full bg-[#2D5BEF] px-3.5 text-[13px] font-semibold text-white">
                  + Новый филиал
                </span>
              )}
            </div>
          </div>

          {/* Branch metadata inputs when creating/editing a branch */}
          {!isMain && (
            <div className="grid grid-cols-1 gap-3 rounded-[18px] bg-[#F5F7FB] p-4 sm:grid-cols-2 dark:bg-slate-800/50">
              <label>
                Название филиала
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="Например: Филиал №2 (Начальная школа)"
                  required
                />
              </label>
              <label>
                Адрес (необязательно)
                <input
                  type="text"
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  placeholder="ул. Навои, д. 15"
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                <label className="inline-check pb-0 text-[14px]">
                  <input
                    type="checkbox"
                    checked={branchActive}
                    onChange={(e) => setBranchActive(e.target.checked)}
                    className="h-4 w-4 accent-[#2D5BEF]"
                  />
                  <span>Филиал активен (учителя могут отмечаться в этой зоне)</span>
                </label>

                {!isNewBranch && (
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void deleteBranch()}
                    className="danger-outline sm h-9 rounded-[12px]"
                  >
                    {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    Удалить филиал
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Zone Header & Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="m-0 text-[19px] font-bold text-[#111318] dark:text-white">
                {isMain ? "Зона основного корпуса" : `Зона: ${branchName || "Новый филиал"}`}
              </h2>
              <span className="text-[14px] text-[#5A606C] dark:text-slate-400">
                Перетащите метку к главным воротам или задайте контур на карте
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-[#F1F2F5] p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setZoneMode("circle")}
                className={
                  zoneMode === "circle"
                    ? "sm h-8 rounded-full border-0 bg-white px-3 text-[13px] font-semibold text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-white"
                    : "sm h-8 rounded-full border-0 bg-transparent px-3 text-[13px] font-medium text-[#5A606C] dark:text-slate-300"
                }
              >
                <Radar className="h-3.5 w-3.5" />
                Круг
              </button>
              <button
                type="button"
                onClick={() => setZoneMode("polygon")}
                className={
                  zoneMode === "polygon"
                    ? "sm h-8 rounded-full border-0 bg-white px-3 text-[13px] font-semibold text-[#111318] shadow-sm hover:bg-white dark:bg-slate-900 dark:text-white"
                    : "sm h-8 rounded-full border-0 bg-transparent px-3 text-[13px] font-medium text-[#5A606C] dark:text-slate-300"
                }
              >
                <Hexagon className="h-3.5 w-3.5" />
                Контур
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={detectHere} className="secondary sm h-9 rounded-[12px]">
              <Compass className="h-3.5 w-3.5 text-[#2D5BEF]" />
              Мои координаты
            </button>
            {zoneMode === "polygon" && (
              <>
                <button
                  type="button"
                  className="secondary sm h-9 rounded-[12px]"
                  onClick={() => setPolygon(createRegularPolygon(mapCenter[0], mapCenter[1], radius, 4))}
                >
                  <Square className="h-3.5 w-3.5 text-[#2D5BEF]" />
                  4-угольник
                </button>
                <button
                  type="button"
                  className="secondary sm h-9 rounded-[12px]"
                  onClick={() => setPolygon(createRegularPolygon(mapCenter[0], mapCenter[1], radius, 5))}
                >
                  <Pentagon className="h-3.5 w-3.5 text-[#2D5BEF]" />
                  5-угольник
                </button>
                <button
                  type="button"
                  className="secondary sm h-9 rounded-[12px]"
                  disabled={polygon.length === 0}
                  onClick={() => setPolygon((prev) => prev.slice(0, -1))}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  className="danger-outline sm h-9 rounded-[12px]"
                  disabled={polygon.length === 0}
                  onClick={() => setPolygon([])}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <span className="badge ok ml-auto tabular-nums">
              {zoneMode === "polygon" ? `${polygon.length} точек · ~${polyArea} м²` : `Круг ${radius} м`}
            </span>
          </div>

          <div className="overflow-hidden rounded-[18px]">
            <Suspense
              fallback={
                <div className="flex h-[360px] items-center justify-center bg-[#E9EFF8] text-sm text-[#5A606C] dark:bg-slate-900">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#2D5BEF]" />
                  Загрузка спутниковой карты…
                </div>
              }
            >
              <SchoolGeofenceMap
                center={mapCenter}
                radius={radius}
                mode={zoneMode}
                polygon={polygon}
                onCenterChange={(nextLat, nextLng) => {
                  setLat(String(nextLat));
                  setLng(String(nextLng));
                }}
                onPolygonChange={(nextPoly) => {
                  setPolygon(nextPoly);
                  if (nextPoly.length >= 3) {
                    const [cLat, cLng] = polygonCentroid(nextPoly);
                    setLat(String(cLat));
                    setLng(String(cLng));
                  }
                }}
              />
            </Suspense>
          </div>

          {/* Radius Slider */}
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-baseline justify-between">
              <label htmlFor="cg-radius" className="text-[16px] font-medium">
                {zoneMode === "circle" ? "Радиус зоны" : "Размер заготовки контура"}
              </label>
              <span className="text-[20px] font-bold tabular-nums text-[#111318] dark:text-white">
                {radius} м
              </span>
            </div>
            <input
              id="cg-radius"
              type="range"
              min={50}
              max={maxRadius}
              step={5}
              value={Math.min(radius, maxRadius)}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="w-full"
            />
            <span className="text-[14px] text-[#5A606C] dark:text-slate-400">
              Обычно хватает 80–150 м: здание и двор корпуса, но без соседних домов.
            </span>
          </div>
        </section>

        {/* Right: Время + Учителя + Параметры школы */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Время */}
          <section className="cg-card flex flex-col gap-3.5 p-5">
            <h2 className="m-0 text-[19px] font-bold text-[#111318] dark:text-white">Время</h2>
            <label className="flex-row items-center justify-between gap-3 text-[16px] font-normal">
              <span>Приход с</span>
              <input
                type="time"
                value={checkInFrom}
                onChange={(e) => setCheckInFrom(e.target.value)}
                className="h-[46px] w-[134px] rounded-[12px] text-[16px] tabular-nums"
              />
            </label>
            <label className="flex-row items-center justify-between gap-3 text-[16px] font-normal">
              <span>Опоздание после</span>
              <input
                type="time"
                value={workStart}
                onChange={(e) => setWorkStart(e.target.value)}
                required
                className="h-[46px] w-[134px] rounded-[12px] text-[16px] tabular-nums"
              />
            </label>
            <label className="flex-row items-center justify-between gap-3 text-[16px] font-normal">
              <span>Уход с</span>
              <input
                type="time"
                value={workEnd}
                onChange={(e) => setWorkEnd(e.target.value)}
                className="h-[46px] w-[134px] rounded-[12px] text-[16px] tabular-nums"
              />
            </label>
          </section>

          {/* Учителя */}
          <section className="cg-card flex flex-col gap-3.5 p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 text-[19px] font-bold text-[#111318] dark:text-white">Учителя</h2>
              <span className="text-[15px] text-[#5A606C] dark:text-slate-400">
                {staffCount !== null ? `${staffCount} в системе` : "…"}
              </span>
            </div>
            <p className="m-0 text-[15px] leading-relaxed text-[#3A3F4B] dark:text-slate-300">
              Добавляйте учителей вручную или импортируйте список из Excel / Google Таблиц. При первом входе учитель сам сфотографирует лицо.
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                to="/staff"
                className="flex h-[46px] items-center justify-center rounded-[12px] bg-[#2D5BEF] px-4 text-[15px] font-semibold text-white no-underline hover:bg-[#1E44C8]"
              >
                + Добавить учителя
              </Link>
              <Link
                to="/staff"
                className="flex h-[46px] items-center justify-center rounded-[12px] border border-[#DDE1E8] bg-white px-4 text-[15px] font-semibold text-[#111318] no-underline hover:bg-[#F5F7FB] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                Список учителей
              </Link>
            </div>
          </section>

          {/* Параметры школы и координаты выбранной зоны */}
          <section className="cg-card flex flex-col gap-3.5 p-5">
            <h2 className="m-0 text-[19px] font-bold text-[#111318] dark:text-white">Параметры школы</h2>
            <label>
              Название школы
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Часовой пояс
              <select
                value={TIMEZONES.includes(timezone) ? timezone : "__custom"}
                onChange={(e) => {
                  if (e.target.value !== "__custom") setTimezone(e.target.value);
                }}
              >
                {TIMEZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
                {!TIMEZONES.includes(timezone) && <option value="__custom">{timezone}</option>}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <label>
                Широта ({isMain ? "основной" : "филиал"})
                <input
                  type="text"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  required
                  className="font-mono-gps text-[13px]"
                />
              </label>
              <label>
                Долгота ({isMain ? "основной" : "филиал"})
                <input
                  type="text"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  required
                  className="font-mono-gps text-[13px]"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
