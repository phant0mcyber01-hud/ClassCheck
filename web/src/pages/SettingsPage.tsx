import { useState, type FormEvent } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Radar,
  Save,
} from "lucide-react";
import { useAuth } from "../auth";
import { PageTransition } from "../components/ui";
import { supabase } from "../supabase";
import { humanError } from "../utils";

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

  const [name, setName] = useState(s.name);
  const [lat, setLat] = useState(String(s.latitude));
  const [lng, setLng] = useState(String(s.longitude));
  const [radius, setRadius] = useState(s.radius_meters);
  const [workStart, setWorkStart] = useState(s.work_start_time.slice(0, 5));
  const [timezone, setTimezone] = useState(s.timezone);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (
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
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      (err) => setError(`Не удалось получить координаты: ${err.message}`),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  const mapUrl = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=18/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`;
  const ringScale = 44 + ((radius - 50) / 100) * 56; // 44..100px radius preview

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Настройки школы и геозоны</h1>
          <div className="muted small mt-0.5">Координаты здания, допустимый радиус отметки и график смены</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form className="card flex flex-col gap-4 lg:col-span-7" onSubmit={submit}>
          <label>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Название школы
            </span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>

          <div className="form-grid">
            <label>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Широта (latitude)
              </span>
              <input type="text" value={lat} onChange={(e) => setLat(e.target.value)} required />
            </label>
            <label>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Долгота (longitude)
              </span>
              <input type="text" value={lng} onChange={(e) => setLng(e.target.value)} required />
            </label>
          </div>

          <div className="actions">
            <button type="button" onClick={detectHere}>
              <Compass className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Подставить текущие координаты браузера
            </button>
            <a
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-emerald-700 no-underline hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
              href={mapUrl}
              target="_blank"
              rel="noreferrer"
            >
              Проверить точку на карте
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <label>
            <span className="inline-flex items-center gap-1.5">
              <Radar className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              Радиус геозоны: <strong className="text-emerald-700 dark:text-emerald-300">{radius} м</strong> (от 50 до
              150 м по ТЗ)
            </span>
            <input
              type="range"
              min={50}
              max={150}
              step={5}
              value={radius}
              onChange={(e) => setRadius(Number(e.target.value))}
              className="accent-emerald-600"
            />
          </label>

          <div className="form-grid">
            <label>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Начало смены (порог «Опоздал»)
              </span>
              <input type="time" value={workStart} onChange={(e) => setWorkStart(e.target.value)} required />
            </label>
            <label>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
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
              <span>Настройки сохранены</span>
            </div>
          )}

          <div className="actions pt-1">
            <button className="primary" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {busy ? "Сохранение…" : "Сохранить настройки"}
            </button>
          </div>
        </form>

        <div className="card relative overflow-hidden lg:col-span-5 flex flex-col justify-between gap-4">
          <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400" />
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Параметры геофенсинга
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{name || "Школа"}</h2>
          </div>

          <div className="bg-grid-pattern relative flex h-48 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60">
            <span
              style={{ width: ringScale * 1.6, height: ringScale * 1.6 }}
              className="absolute rounded-full border-2 border-dashed border-emerald-500/60 bg-emerald-500/10 transition-all duration-200"
            />
            <span className="relative z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white shadow-glow">
              <MapPin className="h-5 w-5" />
            </span>
            <span className="absolute bottom-2.5 right-3 rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-slate-900/90 dark:text-emerald-300">
              R = {radius} м
            </span>
          </div>

          <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/50">
            <div className="flex justify-between gap-2">
              <span className="muted">Координаты центра:</span>
              <strong className="tabular-nums">
                {lat}, {lng}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="muted">Начало смены:</span>
              <strong className="tabular-nums">{workStart}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="muted">Часовой пояс:</span>
              <strong>{timezone}</strong>
            </div>
          </div>

          <a
            href={mapUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 no-underline transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Открыть в OpenStreetMap
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </PageTransition>
  );
}
