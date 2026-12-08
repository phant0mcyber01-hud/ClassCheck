import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Camera,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Moon,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Sun,
  XCircle,
} from "lucide-react";
import { useAuth } from "../auth";
import { FaceScannerModal, type FaceScanResult } from "../components/FaceScannerModal";
import {
  fetchFaceProfileStatus,
  registerFaceProfile,
  resetUserFaceProfile,
  verifyFaceOnly,
} from "../faceAuth";
import { isValidPolygon } from "../geo";
import type { FaceProfile } from "../types";
import { humanError } from "../utils";

function initialsOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-zА-Яа-яЁё0-9]+/, ""))
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function ProfilePage({
  theme,
  onToggleTheme,
}: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  const { profile, school, signOut } = useAuth();
  const navigate = useNavigate();
  const p = profile!;
  const s = school!;
  const isAdmin = p.role === "admin" || p.role === "developer";

  const [faceProfile, setFaceProfile] = useState<FaceProfile | null>(null);
  const [loadingFace, setLoadingFace] = useState(true);
  const [scannerMode, setScannerMode] = useState<"register" | "verify" | null>(null);
  const [resetting, setResetting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadFace = useCallback(async () => {
    setLoadingFace(true);
    try {
      const fp = await fetchFaceProfileStatus();
      setFaceProfile(fp);
    } catch (e) {
      setErr(humanError(e));
    } finally {
      setLoadingFace(false);
    }
  }, []);

  useEffect(() => {
    void loadFace();
  }, [loadFace]);

  async function handleFaceCaptured(result: FaceScanResult) {
    if (scannerMode === "register") {
      const saved = await registerFaceProfile(result.descriptor);
      setFaceProfile(saved);
      setScannerMode(null);
      setErr(null);
      setMsg("Эталон лица сохранён в базе данных школы");
    } else if (scannerMode === "verify") {
      const res = await verifyFaceOnly(result.descriptor, result.descriptor2);
      setScannerMode(null);
      setErr(null);
      setMsg(`Лицо подтверждено сервером (сходство ${res.similarity}%)`);
    }
  }

  async function handleResetFace() {
    if (!isAdmin) return;
    setResetting(true);
    setErr(null);
    setMsg(null);
    try {
      await resetUserFaceProfile();
      setFaceProfile(null);
      setMsg("Эталон лица удалён из базы");
    } catch (e) {
      setErr(humanError(e));
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col px-5 pb-32 pt-6">
      {/* Header */}
      <div className="flex items-center gap-3.5 text-white">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/60 bg-white/20 text-[18px] font-bold">
          {initialsOf(p.full_name)}
        </div>
        <div className="min-w-0">
          <div className="text-[14px] text-[#DCE5FF]">
            {p.role === "developer" ? "Разработчик" : p.role === "admin" ? "Администратор" : "Учитель"}
          </div>
          <h1 className="m-0 truncate text-[22px] font-bold leading-tight text-white">{p.full_name}</h1>
          {p.email && <div className="truncate text-[13px] text-[#DCE5FF]/90">{p.email}</div>}
        </div>
      </div>

      {/* School Info Card */}
      <div className="cg-card mt-5 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold uppercase tracking-wide text-[#5A606C] dark:text-slate-400">
            Школа и график
          </span>
          <span className="badge info">{s.timezone}</span>
        </div>
        <div className="mt-2 text-[18px] font-bold text-[#111318] dark:text-white">{s.name}</div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-[14px] bg-[#F5F7FB] p-3 dark:bg-slate-800/60">
            <div className="flex items-center gap-1.5 text-[12px] text-[#5A606C] dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-[#2D5BEF]" />
              Начало смены
            </div>
            <div className="mt-1 text-[17px] font-bold tabular-nums text-[#111318] dark:text-white">
              {s.work_start_time.slice(0, 5)}
            </div>
          </div>
          <div className="rounded-[14px] bg-[#F5F7FB] p-3 dark:bg-slate-800/60">
            <div className="flex items-center gap-1.5 text-[12px] text-[#5A606C] dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-[#2D5BEF]" />
              Геозона
            </div>
            <div className="mt-1 text-[17px] font-bold tabular-nums text-[#111318] dark:text-white">
              {isValidPolygon(s.geofence_polygon) ? "Контур" : `${s.radius_meters} м`}
            </div>
          </div>
        </div>
      </div>

      {/* Face Profile Card */}
      <div className="cg-card mt-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#EEF2FE] text-[#2D5BEF] dark:bg-blue-950/60 dark:text-blue-300">
              <ScanFace className="h-5 w-5" />
            </span>
            <div>
              <div className="text-[16px] font-semibold text-[#111318] dark:text-white">Сверка лица</div>
              <div className="text-[13px] text-[#5A606C] dark:text-slate-400">
                {loadingFace
                  ? "Проверяем профиль…"
                  : faceProfile
                    ? `Сохранено · ${faceProfile.device_label}`
                    : "Эталон лица ещё не добавлен"}
              </div>
            </div>
          </div>
          {faceProfile && (
            <span className="badge ok">
              <ShieldCheck className="h-3.5 w-3.5" />
              Готово
            </span>
          )}
        </div>

        {msg && (
          <div className="success mt-3 flex items-center gap-2 text-[13px]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{msg}</span>
          </div>
        )}
        {err && <div className="error mt-3 text-[13px]">{err}</div>}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loadingFace || resetting}
            onClick={() => {
              setMsg(null);
              setErr(null);
              setScannerMode(faceProfile ? "verify" : "register");
            }}
            className="primary h-12 flex-1 rounded-[16px] text-[15px]"
          >
            {loadingFace ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {faceProfile ? "Проверить лицо" : "Сфотографировать лицо"}
          </button>
          {faceProfile && isAdmin && (
            <button
              type="button"
              disabled={resetting}
              onClick={handleResetFace}
              className="secondary h-12 rounded-[16px] px-3.5 text-[14px] text-[#9B2C2C]"
            >
              {resetting ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
              Сбросить
            </button>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="cg-card mt-4 divide-y divide-[#EEF0F4] p-2 dark:divide-slate-800">
        {isAdmin && (
          <Link
            to="/presence"
            className="flex h-14 items-center justify-between rounded-[16px] px-3.5 text-[15px] font-semibold text-[#2D5BEF] no-underline hover:bg-[#F5F7FB] dark:text-blue-400 dark:hover:bg-slate-800/60"
          >
            <span className="flex items-center gap-3">
              <LayoutDashboard className="h-5 w-5" />
              Панель администратора
            </span>
            <span>→</span>
          </Link>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex h-14 w-full items-center justify-between rounded-[16px] border-0 bg-transparent px-3.5 text-[15px] font-medium text-[#111318] hover:bg-[#F5F7FB] dark:text-white dark:hover:bg-slate-800/60"
        >
          <span className="flex items-center gap-3">
            {theme === "light" ? <Moon className="h-5 w-5 text-[#5A606C]" /> : <Sun className="h-5 w-5 text-amber-400" />}
            Тема оформления
          </span>
          <span className="text-[14px] text-[#5A606C] dark:text-slate-400">
            {theme === "light" ? "Светлая" : "Тёмная"}
          </span>
        </button>

        <Link
          to="/apps"
          className="flex h-14 items-center justify-between rounded-[16px] px-3.5 text-[15px] font-medium text-[#111318] no-underline hover:bg-[#F5F7FB] dark:text-white dark:hover:bg-slate-800/60"
        >
          <span className="flex items-center gap-3">
            <Smartphone className="h-5 w-5 text-[#5A606C]" />
            Установка на телефон (PWA)
          </span>
          <span className="text-[#5A606C]">→</span>
        </Link>

        <button
          type="button"
          onClick={() => {
            navigate("/", { replace: true });
            void signOut();
          }}
          className="flex h-14 w-full items-center justify-between rounded-[16px] border-0 bg-transparent px-3.5 text-[15px] font-semibold text-[#9B2C2C] hover:bg-[#FDECEC] dark:text-rose-400 dark:hover:bg-rose-950/30"
        >
          <span className="flex items-center gap-3">
            <LogOut className="h-5 w-5" />
            Выйти из аккаунта
          </span>
        </button>
      </div>

      {scannerMode && (
        <FaceScannerModal
          mode={scannerMode}
          title={scannerMode === "register" ? "Регистрация лица" : "Проверка лица"}
          subtitle={
            scannerMode === "register"
              ? "Посмотрите прямо в камеру при хорошем освещении"
              : "Сверяем ваше лицо с эталоном из базы"
          }
          onCancel={() => setScannerMode(null)}
          onCaptured={handleFaceCaptured}
        />
      )}
    </div>
  );
}
