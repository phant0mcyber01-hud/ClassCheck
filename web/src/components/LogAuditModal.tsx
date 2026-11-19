import { useEffect, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Edit3, History, Loader2, PlusCircle, X } from "lucide-react";
import { supabase } from "../supabase";
import { EDIT_REASONS, type AttendanceLog, type EventType, type LogHistory, type Profile } from "../types";
import { formatDateTime, humanError, toLocalInput } from "../utils";

export function HistoryModal({
  log,
  staffMap,
  tz,
  onClose,
}: {
  log: AttendanceLog;
  staffMap: Record<string, Profile>;
  tz: string;
  onClose: () => void;
}) {
  const [items, setItems] = useState<LogHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("attendance_log_history")
      .select("*")
      .eq("log_id", log.id)
      .order("edited_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) setError(humanError(error));
        else setItems((data ?? []) as LogHistory[]);
        setLoading(false);
      });
  }, [log.id]);

  const actionLabel: Record<LogHistory["action"], string> = {
    create: "Создание вручную",
    update: "Изменение времени / типа",
    annul: "Аннулирование",
  };
  const eventLabel = (t: EventType | null) => (t === "check_in" ? "Приход" : t === "check_out" ? "Уход" : "—");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="modal-backdrop"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className="modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>
            <History className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            История изменения отметки
          </h2>
          <button type="button" className="sm" onClick={onClose} aria-label="Закрыть">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
          Сотрудник: <strong className="text-slate-900 dark:text-white">{staffMap[log.user_id]?.full_name ?? log.user_id}</strong>{" "}
          • Текущее значение: {eventLabel(log.event_type)} ({formatDateTime(log.server_timestamp, tz)})
          {log.is_annulled && <span className="ml-1 font-semibold text-rose-600 dark:text-rose-400">• АННУЛИРОВАНА</span>}
        </div>

        {loading && (
          <div className="muted flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            Загрузка истории…
          </div>
        )}
        {error && <div className="error">{error}</div>}
        {!loading && items.length === 0 && (
          <div className="muted text-sm">Запись создана автоматически, ручных изменений не было.</div>
        )}
        <div className="space-y-2.5">
          {items.map((h) => (
            <div className="history-item" key={h.id}>
              <div className="flex items-center justify-between gap-2">
                <strong>{actionLabel[h.action]}</strong>
                <span className="small muted">{formatDateTime(h.edited_at, tz)}</span>
              </div>
              <div className="small muted mt-0.5">Завуч: {staffMap[h.edited_by]?.full_name ?? h.edited_by}</div>
              {h.action === "update" && (
                <div className="small mt-1">
                  Было: {eventLabel(h.old_event_type)} {formatDateTime(h.old_timestamp, tz)} → Стало:{" "}
                  <strong>
                    {eventLabel(h.new_event_type)} {formatDateTime(h.new_timestamp, tz)}
                  </strong>
                </div>
              )}
              {h.action === "create" && (
                <div className="small mt-1">
                  Установлено: {eventLabel(h.new_event_type)} {formatDateTime(h.new_timestamp, tz)}
                </div>
              )}
              <div className="mt-1 text-slate-700 dark:text-slate-200">Причина: {h.reason}</div>
            </div>
          ))}
        </div>

        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Закрыть
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export type EditModalMode =
  | { kind: "create"; defaultUserId?: string; defaultDate?: string }
  | { kind: "update"; log: AttendanceLog }
  | { kind: "annul"; log: AttendanceLog };

export function LogEditModal({
  mode,
  staff,
  tz,
  onClose,
  onSaved,
}: {
  mode: EditModalMode;
  staff: Profile[];
  tz: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initialUserId =
    mode.kind === "create" ? (mode.defaultUserId ?? staff.find((s) => s.is_active)?.id ?? "") : mode.log.user_id;
  const initialTime =
    mode.kind === "create"
      ? `${mode.defaultDate ?? toLocalInput(new Date().toISOString(), tz).slice(0, 10)}T08:30`
      : toLocalInput(mode.log.server_timestamp, tz);
  const initialType: EventType = mode.kind === "create" ? "check_in" : mode.log.event_type;

  const [userId, setUserId] = useState(initialUserId);
  const [eventType, setEventType] = useState<EventType>(initialType);
  const [localTime, setLocalTime] = useState(initialTime);
  const [preset, setPreset] = useState(EDIT_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finalReason = preset === "__custom" ? customReason.trim() : preset;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!finalReason) {
      setError("Укажите причину корректировки");
      return;
    }
    setBusy(true);
    setError(null);

    let res;
    if (mode.kind === "create") {
      res = await supabase.rpc("admin_create_log", {
        p_user_id: userId,
        p_event_type: eventType,
        p_local_time: localTime,
        p_reason: finalReason,
      });
    } else if (mode.kind === "update") {
      res = await supabase.rpc("admin_update_log", {
        p_log_id: mode.log.id,
        p_local_time: localTime,
        p_reason: finalReason,
        p_event_type: eventType,
      });
    } else {
      res = await supabase.rpc("admin_annul_log", {
        p_log_id: mode.log.id,
        p_reason: finalReason,
      });
    }

    setBusy(false);
    if (res.error) {
      setError(humanError(res.error));
    } else {
      onSaved();
    }
  }

  const title =
    mode.kind === "create"
      ? "Добавить отметку вручную"
      : mode.kind === "update"
        ? "Изменить отметку"
        : "Аннулировать отметку";

  const headerIcon =
    mode.kind === "create" ? (
      <PlusCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
    ) : mode.kind === "update" ? (
      <Edit3 className="h-5 w-5 text-amber-600 dark:text-amber-400" />
    ) : (
      <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
    );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="modal-backdrop"
      onClick={onClose}
    >
      <motion.form
        initial={{ opacity: 0, scale: 0.95, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
        className="modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <div className="modal-header">
          <h2>
            {headerIcon}
            {title}
          </h2>
          <button type="button" className="sm" onClick={onClose} aria-label="Закрыть">
            <X className="h-4 w-4" />
          </button>
        </div>

        {mode.kind === "create" && (
          <label>
            Сотрудник
            <select value={userId} onChange={(e) => setUserId(e.target.value)} required>
              {staff
                .filter((s) => s.is_active)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                  </option>
                ))}
            </select>
          </label>
        )}

        {mode.kind !== "annul" ? (
          <>
            <label>
              Тип события
              <select value={eventType} onChange={(e) => setEventType(e.target.value as EventType)}>
                <option value="check_in">Приход на работу</option>
                <option value="check_out">Уход с работы</option>
              </select>
            </label>
            <label>
              Дата и время (по часам школы)
              <input
                type="datetime-local"
                value={localTime}
                onChange={(e) => setLocalTime(e.target.value)}
                required
              />
            </label>
          </>
        ) : (
          <div className="error flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Отметка {mode.log.event_type === "check_in" ? "«Приход»" : "«Уход»"} от{" "}
              {formatDateTime(mode.log.server_timestamp, tz)} будет аннулирована и исключена из табеля, но останется в
              журнале аудита.
            </span>
          </div>
        )}

        <label>
          Причина изменения (обязательно)
          <select value={preset} onChange={(e) => setPreset(e.target.value)}>
            {EDIT_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
            <option value="__custom">Другая причина (указать вручную)</option>
          </select>
        </label>

        {preset === "__custom" && (
          <label>
            Комментарий
            <textarea
              rows={2}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="Укажите причину правки…"
              required
            />
          </label>
        )}

        {error && <div className="error">{error}</div>}
        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Отмена
          </button>
          <button className={mode.kind === "annul" ? "danger" : "primary"} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Сохранение…" : mode.kind === "annul" ? "Аннулировать" : "Сохранить"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}
