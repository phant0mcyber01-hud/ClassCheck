import { useState, type FormEvent } from "react";
import { useAuth } from "../auth";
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
    if (Number.isNaN(latitude) || Number.isNaN(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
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

  return (
    <div>
      <div className="page-header">
        <h1>Настройки школы и геозоны</h1>
      </div>

      <form className="card" style={{ maxWidth: 640, display: "flex", flexDirection: "column", gap: 16 }} onSubmit={submit}>
        <label>
          Название школы
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>

        <div className="form-grid">
          <label>
            Широта (latitude)
            <input type="text" value={lat} onChange={(e) => setLat(e.target.value)} required />
          </label>
          <label>
            Долгота (longitude)
            <input type="text" value={lng} onChange={(e) => setLng(e.target.value)} required />
          </label>
        </div>

        <div className="actions">
          <button type="button" onClick={detectHere}>
            Подставить текущие координаты браузера
          </button>
          <a
            className="small"
            href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(lat)}&mlon=${encodeURIComponent(lng)}#map=18/${encodeURIComponent(lat)}/${encodeURIComponent(lng)}`}
            target="_blank"
            rel="noreferrer"
          >
            Проверить точку на карте ↗
          </a>
        </div>

        <label>
          Радиус геозоны: <strong>{radius} м</strong> (от 50 до 150 м по ТЗ)
          <input
            type="range"
            min={50}
            max={150}
            step={5}
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
          />
        </label>

        <div className="form-grid">
          <label>
            Начало смены (порог «Опоздал»)
            <input type="time" value={workStart} onChange={(e) => setWorkStart(e.target.value)} required />
          </label>
          <label>
            Часовой пояс школы
            <select value={TIMEZONES.includes(timezone) ? timezone : "__custom"} onChange={(e) => {
              if (e.target.value !== "__custom") setTimezone(e.target.value);
            }}>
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
        {saved && <div className="success">Настройки сохранены</div>}

        <div className="actions">
          <button className="primary" disabled={busy}>
            {busy ? "Сохранение…" : "Сохранить настройки"}
          </button>
        </div>
      </form>
    </div>
  );
}
