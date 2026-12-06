import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Loader2,
  Mail,
  RotateCcw,
  ScanFace,
  Search,
  Shield,
  Terminal,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../auth";
import { StaffImportModal } from "../components/StaffImportModal";
import { Avatar, PageTransition, useScreenSize } from "../components/ui";
import { extractFaceDescriptorFromFile, registerFaceProfile, resetUserFaceProfile } from "../faceAuth";
import { supabase } from "../supabase";
import type { FaceProfile, Profile, Role } from "../types";
import { humanError, maskEmail } from "../utils";

export default function StaffPage() {
  const { profile: me, school } = useAuth();
  const { isCompact } = useScreenSize();
  const [staff, setStaff] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [maskPii, setMaskPii] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [resetUser, setResetUser] = useState<Profile | null>(null);
  const [roleBusyId, setRoleBusyId] = useState<string | null>(null);
  const [facesByUser, setFacesByUser] = useState<Record<string, FaceProfile>>({});
  const [faceBusyId, setFaceBusyId] = useState<string | null>(null);
  const photoTargetRef = useRef<Profile | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [usersRes, faceRes] = await Promise.all([
      supabase.from("users").select("*").order("full_name"),
      supabase
        .from("user_face_profiles")
        .select("id, user_id, school_id, device_label, registered_by, created_at, updated_at, last_used_at"),
    ]);

    if (usersRes.error) {
      setError(humanError(usersRes.error));
    } else {
      setError(null);
      setStaff((usersRes.data ?? []) as Profile[]);
    }

    if (faceRes.error) {
      setFacesByUser({});
    } else {
      const next: Record<string, FaceProfile> = {};
      for (const fp of (faceRes.data ?? []) as FaceProfile[]) {
        next[fp.user_id] = fp;
      }
      setFacesByUser(next);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function invokeAdminUsers(body: Record<string, unknown>) {
    const { data, error } = await supabase.functions.invoke("admin-users", { body });
    if (error) {
      const msg = (data as { message?: string; error?: string } | null)?.message ?? error.message;
      throw new Error(msg);
    }
    if (data && typeof data === "object" && "error" in data) {
      const d = data as { error: string; message?: string };
      throw new Error(d.message ?? d.error);
    }
    return data;
  }

  async function toggleActive(u: Profile) {
    setError(null);
    setMessage(null);
    try {
      await invokeAdminUsers({ action: "set_active", user_id: u.id, is_active: !u.is_active });
      setMessage(u.is_active ? `Сотрудник ${u.full_name} деактивирован` : `Сотрудник ${u.full_name} активирован`);
      await load();
    } catch (e) {
      setError(humanError(e));
    }
  }

  async function changeRole(u: Profile, nextRole: Role) {
    if (nextRole === u.role) return;
    setError(null);
    setMessage(null);
    setRoleBusyId(u.id);
    try {
      await invokeAdminUsers({ action: "set_role", user_id: u.id, role: nextRole });
      const label = nextRole === "developer" ? "Разработчик" : nextRole === "admin" ? "Завуч" : "Учитель";
      setMessage(`Роль для ${u.full_name} изменена на «${label}»`);
      await load();
    } catch (e) {
      setError(humanError(e));
    } finally {
      setRoleBusyId(null);
    }
  }

  async function resetFace(u: Profile) {
    setError(null);
    setMessage(null);
    setFaceBusyId(u.id);
    try {
      await resetUserFaceProfile(u.id);
      setMessage(`Эталон лица сотрудника ${u.full_name} удалён. Сотрудник сможет заново сфотографироваться`);
      await load();
    } catch (e) {
      setError(humanError(e));
    } finally {
      setFaceBusyId(null);
    }
  }

  function triggerFacePhotoUpload(u: Profile) {
    photoTargetRef.current = u;
    photoInputRef.current?.click();
  }

  async function handleFacePhotoSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const target = photoTargetRef.current;
    photoTargetRef.current = null;
    if (!file || !target) return;

    setError(null);
    setMessage(null);
    setFaceBusyId(target.id);
    try {
      const descriptor = await extractFaceDescriptorFromFile(file);
      await registerFaceProfile(descriptor, {
        userId: target.id,
        deviceLabel: "Фото загружено завучем",
      });
      setMessage(`Лицо сотрудника ${target.full_name} распознано и сохранено в базе`);
      await load();
    } catch (err) {
      setError(humanError(err));
    } finally {
      setFaceBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((s) => {
      if (!q) return true;
      if (s.full_name.toLowerCase().includes(q)) return true;
      return !maskPii && (s.email ?? "").toLowerCase().includes(q);
    });
  }, [staff, search, maskPii]);

  const activeCount = useMemo(() => staff.filter((s) => s.is_active).length, [staff]);

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <h1>Сотрудники школы</h1>
          <div className="muted small mt-0.5">Управление учётными записями учителей и администрации</div>
        </div>
        <div className="actions w-full sm:w-auto">
          <button type="button" className="secondary w-full sm:w-auto" onClick={() => setImportOpen(true)}>
            <FileSpreadsheet className="h-4 w-4" />
            Импорт (Excel / Word / Sheets)
          </button>
          <button type="button" className="primary w-full sm:w-auto" onClick={() => setCreateOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Добавить сотрудника
          </button>
        </div>
      </div>

      <div className="toolbar">
        <label className="min-w-[220px] flex-1 sm:max-w-sm">
          Поиск по ФИО или email
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Иванова…"
              className="w-full pl-10"
            />
          </div>
        </label>
        <button
          type="button"
          className="sm w-full sm:w-auto"
          data-no-telemetry
          onClick={() => setMaskPii((v) => !v)}
        >
          {maskPii ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {maskPii ? "Показать email" : "Скрыть email (ПДн)"}
        </button>
        <div className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:ml-auto sm:w-auto">
          <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>
            Всего: <strong>{staff.length}</strong> (активных: <strong>{activeCount}</strong>)
          </span>
        </div>
      </div>

      {error && <div className="error">{error}</div>}
      {message && (
        <div className="success flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {loading ? (
        <div className="card flex items-center justify-center gap-2 py-10 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Загрузка…</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Сотрудники не найдены
        </div>
      ) : isCompact ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtered.map((u) => {
            const fp = facesByUser[u.id];
            const canManageFace = u.role !== "developer" || me?.role === "developer" || u.id === me!.id;
            return (
              <div key={u.id} className="card space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={u.full_name} role={u.role} size="md" />
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900 dark:text-white">
                        {u.full_name}
                        {u.id === me!.id && (
                          <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            вы
                          </span>
                        )}
                      </div>
                      {u.email && (
                        <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {maskPii ? maskEmail(u.email) : u.email}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className={`badge ${u.is_active ? "ok" : "err"}`}>
                    {u.is_active ? "Активен" : "Деактивирован"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <RoleBadge role={u.role} />
                  {fp ? (
                    <span className="badge ok" title={fp.device_label}>
                      <ScanFace className="h-3.5 w-3.5" />
                      Лицо в БД
                    </span>
                  ) : (
                    <span className="badge neutral">
                      <Camera className="h-3.5 w-3.5" />
                      Лицо не добавлено
                    </span>
                  )}
                  {u.id !== me!.id && (me?.role === "developer" || u.role !== "developer") && (
                    <select
                      aria-label={`Назначить роль для ${u.full_name}`}
                      className="px-2 py-1 text-xs"
                      value={u.role}
                      disabled={roleBusyId === u.id}
                      onChange={(e) => changeRole(u, e.target.value as Role)}
                    >
                      <option value="teacher">Учитель</option>
                      <option value="admin">Завуч</option>
                      {me?.role === "developer" && <option value="developer">Разработчик</option>}
                    </select>
                  )}
                </div>

                <div className="actions pt-1">
                  <button type="button" className="sm flex-1" onClick={() => setEditUser(u)}>
                    <Edit3 className="h-3 w-3" />
                    Изменить
                  </button>
                  <button type="button" className="sm flex-1" onClick={() => setResetUser(u)}>
                    <KeyRound className="h-3 w-3" />
                    Пароль
                  </button>
                  {canManageFace && (
                    <button
                      type="button"
                      className="sm flex-1"
                      disabled={faceBusyId === u.id}
                      onClick={() => triggerFacePhotoUpload(u)}
                    >
                      {faceBusyId === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
                      {fp ? "Обновить фото" : "Фото лица"}
                    </button>
                  )}
                  {fp && canManageFace && (
                    <button
                      type="button"
                      className="sm flex-1"
                      disabled={faceBusyId === u.id}
                      onClick={() => resetFace(u)}
                    >
                      <RotateCcw className="h-3 w-3" />
                      Сбросить лицо
                    </button>
                  )}
                  {u.id !== me!.id && (
                    <button
                      type="button"
                      className={`sm w-full ${u.is_active ? "danger-outline" : ""}`}
                      onClick={() => toggleActive(u)}
                    >
                      {u.is_active ? <UserX className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                      {u.is_active ? "Деактивировать" : "Активировать"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ФИО</th>
                <th>Email</th>
                <th>Роль</th>
                <th>Статус</th>
                <th>Лицо в базе</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => {
                const fp = facesByUser[u.id];
                const canManageFace = u.role !== "developer" || me?.role === "developer" || u.id === me!.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={u.full_name} role={u.role} size="sm" />
                        <div>
                          <strong className="text-slate-900 dark:text-white">{u.full_name}</strong>
                          {u.id === me!.id && (
                            <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                              вы
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="muted">
                      {u.email ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 opacity-70" />
                          {maskPii ? maskEmail(u.email) : u.email}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        {u.id !== me!.id && (me?.role === "developer" || u.role !== "developer") ? (
                          <select
                            aria-label={`Назначить роль для ${u.full_name}`}
                            className="px-2 py-1 text-xs font-medium"
                            value={u.role}
                            disabled={roleBusyId === u.id}
                            onChange={(e) => changeRole(u, e.target.value as Role)}
                          >
                            <option value="teacher">Учитель</option>
                            <option value="admin">Завуч</option>
                            {me?.role === "developer" && <option value="developer">Разработчик</option>}
                          </select>
                        ) : (
                          <RoleBadge role={u.role} />
                        )}
                        {roleBusyId === u.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${u.is_active ? "ok" : "err"}`}>
                        {u.is_active ? "Активен" : "Деактивирован"}
                      </span>
                    </td>
                    <td>
                      {fp ? (
                        <span className="badge ok" title={fp.device_label}>
                          <ScanFace className="h-3.5 w-3.5" />
                          Лицо в БД
                        </span>
                      ) : (
                        <span className="muted small">Не добавлено</span>
                      )}
                    </td>
                    <td>
                      <div className="actions">
                        <button type="button" className="sm" onClick={() => setEditUser(u)}>
                          <Edit3 className="h-3 w-3" />
                          Изменить
                        </button>
                        <button type="button" className="sm" onClick={() => setResetUser(u)}>
                          <KeyRound className="h-3 w-3" />
                          Пароль
                        </button>
                        {canManageFace && (
                          <button
                            type="button"
                            className="sm"
                            disabled={faceBusyId === u.id}
                            onClick={() => triggerFacePhotoUpload(u)}
                            title="Загрузить фото лица сотрудника в базу"
                          >
                            {faceBusyId === u.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
                            {fp ? "Обновить фото" : "Фото лица"}
                          </button>
                        )}
                        {fp && canManageFace && (
                          <button
                            type="button"
                            className="sm"
                            disabled={faceBusyId === u.id}
                            onClick={() => resetFace(u)}
                          >
                            <RotateCcw className="h-3 w-3" />
                            Сбросить лицо
                          </button>
                        )}
                        {u.id !== me!.id && (
                          <button
                            type="button"
                            className={`sm ${u.is_active ? "danger-outline" : ""}`}
                            onClick={() => toggleActive(u)}
                          >
                            {u.is_active ? <UserX className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                            {u.is_active ? "Деактивировать" : "Активировать"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFacePhotoSelected}
      />

      {createOpen && (
        <CreateStaffModal
          canAssignDeveloper={me?.role === "developer"}
          invokeAdminUsers={invokeAdminUsers}
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            setMessage("Сотрудник добавлен");
            load();
          }}
        />
      )}

      {editUser && (
        <EditStaffModal
          user={editUser}
          isSelf={editUser.id === me!.id}
          canAssignDeveloper={me?.role === "developer"}
          onClose={() => setEditUser(null)}
          onSaved={() => {
            setEditUser(null);
            setMessage("Данные сотрудника обновлены");
            load();
          }}
        />
      )}

      {resetUser && (
        <ResetPasswordModal
          user={resetUser}
          invokeAdminUsers={invokeAdminUsers}
          onClose={() => setResetUser(null)}
          onDone={() => {
            setResetUser(null);
            setMessage(`Пароль для ${resetUser.full_name} обновлён`);
          }}
        />
      )}
      {importOpen && (
        <StaffImportModal
          schoolName={school?.name ?? "Школа"}
          invokeAdminUsers={invokeAdminUsers}
          onClose={() => setImportOpen(false)}
          onImported={(count) => {
            setImportOpen(false);
            setMessage(`Импортировано сотрудников: ${count}`);
            load();
          }}
        />
      )}
    </PageTransition>
  );
}

function RoleBadge({ role }: { role: Role }) {
  if (role === "developer") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800">
        <Terminal className="h-3.5 w-3.5" />
        Разработчик
      </span>
    );
  }
  if (role === "admin") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        <Shield className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
        Завуч / Администратор
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
      <GraduationCap className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
      Учитель
    </span>
  );
}

function CreateStaffModal({
  canAssignDeveloper,
  invokeAdminUsers,
  onClose,
  onCreated,
}: {
  canAssignDeveloper: boolean;
  invokeAdminUsers: (body: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("teacher");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await invokeAdminUsers({ action: "create", full_name: fullName, email, password, role });
      onCreated();
    } catch (err) {
      setError(humanError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="modal-backdrop" onClick={onClose}>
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
            <UserPlus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            Новый сотрудник
          </h2>
          <button type="button" className="sm" onClick={onClose} aria-label="Закрыть">
            <X className="h-4 w-4" />
          </button>
        </div>
        <label>
          ФИО
          <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoFocus />
        </label>
        <label>
          Email (для входа)
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Временный пароль (от 8 символов)
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        </label>
        <label>
          Роль
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="teacher">Учитель</option>
            <option value="admin">Завуч / Администратор</option>
            {canAssignDeveloper && <option value="developer">Разработчик</option>}
          </select>
        </label>
        {error && <div className="error">{error}</div>}
        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="primary" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Создание…" : "Создать"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}

function EditStaffModal({
  user,
  isSelf,
  canAssignDeveloper,
  onClose,
  onSaved,
}: {
  user: Profile;
  isSelf: boolean;
  canAssignDeveloper: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fullName, setFullName] = useState(user.full_name);
  const [role, setRole] = useState<Role>(user.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.from("users").update({ full_name: fullName.trim(), role }).eq("id", user.id);
    setBusy(false);
    if (error) setError(humanError(error));
    else onSaved();
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="modal-backdrop" onClick={onClose}>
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
            <Edit3 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            Редактирование сотрудника
          </h2>
          <button type="button" className="sm" onClick={onClose} aria-label="Закрыть">
            <X className="h-4 w-4" />
          </button>
        </div>
        <label>
          ФИО
          <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </label>
        <label>
          Роль
          <select value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={isSelf}>
            <option value="teacher">Учитель</option>
            <option value="admin">Завуч / Администратор</option>
            {(canAssignDeveloper || user.role === "developer") && (
              <option value="developer">Разработчик</option>
            )}
          </select>
        </label>
        {error && <div className="error">{error}</div>}
        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="primary" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Сохранение…" : "Сохранить"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}

function ResetPasswordModal({
  user,
  invokeAdminUsers,
  onClose,
  onDone,
}: {
  user: Profile;
  invokeAdminUsers: (body: Record<string, unknown>) => Promise<unknown>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await invokeAdminUsers({ action: "reset_password", user_id: user.id, password });
      onDone();
    } catch (err) {
      setError(humanError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="modal-backdrop" onClick={onClose}>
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
            <KeyRound className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            Сброс пароля: {user.full_name}
          </h2>
          <button type="button" className="sm" onClick={onClose} aria-label="Закрыть">
            <X className="h-4 w-4" />
          </button>
        </div>
        <label>
          Новый пароль (от 8 символов)
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required />
        </label>
        {error && <div className="error">{error}</div>}
        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="primary" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "Обновление…" : "Сменить пароль"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  );
}
