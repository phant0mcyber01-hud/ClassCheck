import { Suspense, lazy, useState, type FormEvent } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Globe,
  Hexagon,
  Loader2,
  MapPin,
  Pentagon,
  Radar,
  RotateCcw,
  Save,
  Square,
  Trash2,
} from "lucide-react";
import { useAuth } from "../auth";
import { PageTransition } from "../components/ui";
import {
  createRegularPolygon,
  isValidPolygon,
  polygonAreaSqMeters,
  polygonCentroid,
  type LatLng,
} from "../geo";
import { supabase } from "../supabase";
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

export default function SettingsPage() {
  const { school, reloadSchool } = useAuth();
  const s = school!;

  const initialPolygon: LatLng[] = isValidPolygon(s.geofence_polygon)
    ? s.geofence_polygon
    : createRegularPolygon(s.latitude, s.longitude, s.radius_meters, 4);

  const [name, setName] = useState(s.name);
  const [lat, setLat] = useState(String(s.latitude));
  const [lng, setLng] = useState(String(s.longitude));
  const [radius, setRadius] = useState(s.radius_meters);
  const [zoneMode, setZoneMode] = useState<"polygon" | "circle">(
    isValidPolygon(s.geofence_polygon) ? "polygon" : "circle",
  );
  const [polygon, setPolygon] = useState<LatLng[]>(initialPolygon);
  const [workStart, setWorkStart] = useState(s.work_start_time.slice(0, 5));
  const [timezone, setTimezone] = useState(s.timezone);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  const mapCenter: [number, number] = [
    Number.isFinite(parsedLat) ? parsedLat : s.latitude,
    Number.isFinite(parsedLng) ? parsedLng : s.longitude,
  ];

  async function submit(e: FormEvent) {
    e.preventDefault();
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
    setSaved(false);
    const { error } = await supabase
      .from("schools")
      .update({
        name: name.trim(),
        latitude,
        longitude,
        radius_meters: radius,
        geofence_polygon: zoneMode === "polygon" ? polygon : null,
        work_start_time: workStart,
        timezone: timezone.trim(),
      })
      .eq("id", s.id);
    setBusy(false);
    if (error) {
      setError(humanError(error));
    } else {
      await reloadSchool();
      setSaved(true);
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

  const googleMapsUrl = `https://www.google.com/maps?q=${encodeURIComponent(String(mapCenter[0]))},${encodeURIComponent(String(mapCenter[1]))}`;
  const yandexMapsUrl = `https://yandex.ru/maps/?pt=${encodeURIComponent(String(mapCenter[1]))},${encodeURIComponent(String(mapCenter[0]))}&z=18&l=sat,skl`;
  const polyArea = polygon.length >= 3 ? Math.round(polygonAreaSqMeters(polygon)) : 0;

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Настройки школы и геозоны</h1>
          <div className="muted small mt-0.5">
            Интерактивная спутниковая карта, границы территории (4-угольник / 5-угольник / полигон) и график смены
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form className="card flex flex-col gap-4 lg:col-span-6" onSubmit={submit}>
          <label>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Название школы
            </span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>

          {/* Выбор типа геозоны */}
          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">Тип геозоны</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setZoneMode("polygon")}
                className={`justify-start text-left text-xs ${
                  zoneMode === "polygon"
                    ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600 dark:bg-blue-950/60 dark:text-blue-200"
                    : ""
                }`}
              >
                <Hexagon className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>Контур территории (4/5-уг)</span>
              </button>
              <button
                type="button"
                onClick={() => setZoneMode("circle")}
                className={`justify-start text-left text-xs ${
                  zoneMode === "circle"
                    ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600 dark:bg-blue-950/60 dark:text-blue-200"
                    : ""
                }`}
              >
                <Radar className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>Круг по радиусу ({radius} м)</span>
              </button>
            </div>
          </div>

          <div className="form-grid">
            <label>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Широта (latitude)
              </span>
              <input type="text" value={lat} onChange={(e) => setLat(e.target.value)} required />
            </label>
            <label>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Долгота (longitude)
              </span>
              <input type="text" value={lng} onChange={(e) => setLng(e.target.value)} required />
            </label>
          </div>

          <div className="actions">
            <button type="button" onClick={detectHere}>
              <Compass className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Подставить текущие координаты браузера
            </button>
          </div>

          <label>
            <span className="inline-flex items-center gap-1.5">
              <Radar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              {zoneMode === "circle" ? (
                <>
                  Радиус геозоны: <strong className="text-blue-700 dark:text-blue-300">{radius} м</strong> (от 50 до 150 м)
                </>
              ) : (
                <>
                  Масштаб заготовки 4/5-угольника:{" "}
                  <strong className="text-blue-700 dark:text-blue-300">{radius} м</strong> от центра
                </>
              )}
            </span>
            <input
              type="range"
              min={50}
              max={150}
              step={5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="accent-blue-600"
            />
          </label>

          <div className="form-grid">
            <label>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Начало смены (порог «Опоздал»)
              </span>
              <input type="time" value={workStart} onChange={(e) => setWorkStart(e.target.value)} required />
            </label>
            <label>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Часовой пояс школы
              </span>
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
          </div>

          {error && <div className="error">{error}</div>}
          {saved && (
            <div className="success flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Настройки и геозона сохранены</span>
            </div>
          )}

          <div className="actions pt-1">
            <button className="primary" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {busy ? "Сохранение…" : "Сохранить настройки"}
            </button>
          </div>
        </form>

        {/* Интерактивная спутниковая карта и редактор контура */}
        <div className="card relative flex flex-col justify-between gap-4 overflow-hidden lg:col-span-6">
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-blue-700 via-blue-500 to-sky-400" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Интерактивная карта территории
              </div>
              <h2 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">{name || "Школа"}</h2>
            </div>
            <span className="badge ok tabular-nums">
              {zoneMode === "polygon" ? `${polygon.length} точек • ~${polyArea} м²` : `Круг R = ${radius} м`}
            </span>
          </div>

          {zoneMode === "polygon" && (
            <div className="flex flex-wrap gap-1.5 rounded-lg border border-blue-200/80 bg-blue-50/60 p-2.5 dark:border-blue-900/70 dark:bg-blue-950/30">
              <button
                type="button"
                className="sm"
                onClick={() => setPolygon(createRegularPolygon(mapCenter[0], mapCenter[1], radius, 4))}
              >
                <Square className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                4-угольник
              </button>
              <button
                type="button"
                className="sm"
                onClick={() => setPolygon(createRegularPolygon(mapCenter[0], mapCenter[1], radius, 5))}
              >
                <Pentagon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                5-угольник
              </button>
              <button
                type="button"
                className="sm"
                disabled={polygon.length === 0}
                onClick={() => setPolygon((prev) => prev.slice(0, -1))}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Убрать точку
              </button>
              <button
                type="button"
                className="sm danger-outline"
                disabled={polygon.length === 0}
                onClick={() => setPolygon([])}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Очистить
              </button>
            </div>
          )}

          <Suspense
            fallback={
              <div className="flex h-80 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" />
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

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Открыть в Google Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={yandexMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Яндекс Карты (Спутник)
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
