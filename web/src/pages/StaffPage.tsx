import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../auth";
import { supabase } from "../supabase";
import type { Profile, Role } from "../types";
import { humanError } from "../utils";

export default function StaffPage() {
  const { profile: me } = useAuth();
  const [staff, setStaff] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [resetUser, setResetUser] = useState<Profile | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("users").select("*").order("full_name");
    if (error) setError(humanError(error));
    else {
      setError(null);
      setStaff((data ?? []) as Profile[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function invokeAdminUsers(body: Record<string, unknown>) {
    const { data, error } = await supabase.functions.invoke("admin-users", { body });
    if (error) {
      // Попробуем извлечь текст ошибки из ответа Edge Function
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

  const filtered = staff.filter((s) => {
    const q = search.trim().toLowerCase();
    return !q || s.full_name.toLowerCase().includes(q) || (s.email ?? "").toLowerCase().includes(q);
  });

  return (
    <div>
      <div className="page-header">
        <h1>Сотрудники школы</h1>
        <button className="primary" onClick={() => setCreateOpen(true)}>
          + Добавить сотрудника
        </button>
      </div>

      <div className="toolbar">
        <label style={{ minWidth: 260 }}>
          Поиск по ФИО или email
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Иванова…" />
        </label>
      </div>

      {error && <div className="error" style={{ marginBottom: 14 }}>{error}</div>}
      {message && <div className="success" style={{ marginBottom: 14 }}>{message}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ФИО</th>
              <th>Email</th>
              <th>Роль</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="muted">
                  Загрузка…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  Сотрудники не найдены
                </td>
              </tr>
            ) : (
              filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.full_name}</strong>
                    {u.id === me!.id && <span className="muted small"> (вы)</span>}
                  </td>
                  <td className="muted">{u.email ?? "—"}</td>
                  <td>{u.role === "admin" ? "Завуч / Администратор" : "Учитель"}</td>
                  <td>
                    <span className={`badge ${u.is_active ? "ok" : "err"}`}>
                      {u.is_active ? "Активен" : "Деактивирован"}
                    </span>
                  </td>
                  <td>
                    <div className="actions">
                      <button className="sm" onClick={() => setEditUser(u)}>
                        Изменить
                      </button>
                      <button className="sm" onClick={() => setResetUser(u)}>
                        Сбросить пароль
                      </button>
                      {u.id !== me!.id && (
                        <button
                          className={`sm ${u.is_active ? "danger-outline" : ""}`}
                          onClick={() => toggleActive(u)}
                        >
                          {u.is_active ? "Деактивировать" : "Активировать"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {createOpen && (
        <CreateStaffModal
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
    </div>
  );
}

function CreateStaffModal({
  invokeAdminUsers,
  onClose,
  onCreated,
}: {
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
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-header">
          <h2>Новый сотрудник</h2>
          <button type="button" className="sm" onClick={onClose}>
            ✕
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
          </select>
        </label>
        {error && <div className="error">{error}</div>}
        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Создание…" : "Создать"}
          </button>
        </div>
      </form>
    </div>
  );
}

function EditStaffModal({
  user,
  isSelf,
  onClose,
  onSaved,
}: {
  user: Profile;
  isSelf: boolean;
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
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-header">
          <h2>Редактирование сотрудника</h2>
          <button type="button" className="sm" onClick={onClose}>
            ✕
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
          </select>
        </label>
        {error && <div className="error">{error}</div>}
        <div className="modal-footer">
          <button type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Сохранение…" : "Сохранить"}
          </button>
        </div>
      </form>
    </div>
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
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-header">
          <h2>Сброс пароля: {user.full_name}</h2>
          <button type="button" className="sm" onClick={onClose}>
            ✕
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
            {busy ? "Обновление…" : "Сменить пароль"}
          </button>
        </div>
      </form>
    </div>
  );
}
