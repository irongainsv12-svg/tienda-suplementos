import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Loader2, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { cleanText, isValidEmail } from "../lib/sanitize";

const ACCESS_URL = "https://irongainsv.vercel.app/admin";

const ROLE_LABELS = {
  owner: "Propietario",
  admin: "Administrador",
  editor: "Editor",
};

const STATUS_LABELS = {
  active: "Activo",
  invited: "Pendiente",
  disabled: "Desactivado",
};

const ROLE_ORDER = {
  owner: 0,
  admin: 1,
  editor: 2,
};

function formatLastAccess(iso) {
  if (!iso) return "Sin ingresos aún";
  try {
    return (
      "Último acceso: " +
      new Intl.DateTimeFormat("es-SV", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso))
    );
  } catch {
    return "Último acceso registrado";
  }
}

function sortUsers(list) {
  return [...list].sort((a, b) => {
    const ra = ROLE_ORDER[a.role] ?? 9;
    const rb = ROLE_ORDER[b.role] ?? 9;
    if (ra !== rb) return ra - rb;
    return String(b.created_at || "").localeCompare(String(a.created_at || ""));
  });
}

function statusClass(status) {
  if (status === "active") return "pill-state--on";
  if (status === "invited") return "pill-state--pending";
  return "pill-state--bad";
}

export default function UsersAdmin({ currentUser }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [lastInvited, setLastInvited] = useState(null);
  const [copied, setCopied] = useState(false);

  const canManage = currentUser?.role === "owner" || currentUser?.role === "admin";

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("admin_users")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      if (error.code === "42P01" || error.message?.includes("admin_users")) {
        setMissingTable(true);
      } else {
        setMissingTable(false);
        toast.error(`No se pudo cargar usuarios: ${error.message}`);
      }
      setRows([]);
    } else {
      setMissingTable(false);
      setRows(sortUsers(data || []));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const copyAccessLink = async () => {
    let ok = false;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(ACCESS_URL);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = ACCESS_URL;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      toast.success("Enlace de acceso copiado para compartir por WhatsApp.");
      setTimeout(() => setCopied(false), 2500);
    } else {
      toast.error(`No se pudo copiar automáticamente. Usa: ${ACCESS_URL}`);
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    setInviteError("");
    const cleanName = cleanText(fullName, 120);
    const em = email.trim().toLowerCase();
    const safeRole = role === "admin" ? "admin" : "editor";

    if (!cleanName) {
      const msg = "Ingresa el nombre del usuario.";
      setInviteError(msg);
      toast.error(msg);
      return;
    }
    if (!isValidEmail(em) || em.length > 254) {
      const msg = "Ingresa un correo electrónico válido.";
      setInviteError(msg);
      toast.error(msg);
      return;
    }

    setInviteBusy(true);
    const { error } = await supabase.from("admin_users").insert({
      email: em,
      full_name: cleanName,
      role: safeRole,
      status: "invited",
    });
    setInviteBusy(false);

    if (error) {
      let msg = `Error al invitar: ${error.message}`;
      if (error.code === "23505") {
        msg = "Ya existe un usuario con ese correo.";
      } else if (error.code === "42501") {
        msg = "No tienes permisos para invitar usuarios.";
      } else if (error.code === "42P01" || error.message?.includes("admin_users")) {
        msg = "Ejecuta primero supabase/admin_users.sql en el SQL Editor de Supabase.";
      }
      setInviteError(msg);
      toast.error(msg);
      return;
    }

    setLastInvited({ email: em, full_name: cleanName, role: safeRole });
    setFullName("");
    setEmail("");
    setRole("editor");
    toast.success(`Invitación creada para ${cleanName}.`);
    load();
  };

  const handleRoleChange = async (user, nextRole) => {
    if (user.role === "owner" || user.role === nextRole) return;
    if (nextRole !== "admin" && nextRole !== "editor") return;
    setBusyId(user.id);
    const { error } = await supabase.from("admin_users").update({ role: nextRole }).eq("id", user.id);
    setBusyId(null);
    if (error) {
      toast.error(error.code === "42501" ? "No tienes permisos para cambiar roles." : error.message);
      return;
    }
    toast.success(`Rol de ${user.full_name || user.email} actualizado a ${ROLE_LABELS[nextRole]}.`);
    load();
  };

  const handleToggleStatus = async (user) => {
    if (user.role === "owner") return;
    const nextStatus = user.status === "disabled" ? "active" : "disabled";
    setBusyId(user.id);
    const { error } = await supabase.from("admin_users").update({ status: nextStatus }).eq("id", user.id);
    setBusyId(null);
    if (error) {
      toast.error(error.code === "42501" ? "No tienes permisos para cambiar el estado." : error.message);
      return;
    }
    toast.success(
      `${user.full_name || user.email}: ${nextStatus === "active" ? "cuenta activada" : "cuenta desactivada"}.`
    );
    load();
  };

  const handleDelete = async (user) => {
    if (user.role === "owner") return;
    const label = user.full_name ? `${user.full_name} (${user.email})` : user.email;
    if (!window.confirm(`¿Eliminar a ${label} del panel? Perderá el acceso inmediatamente.`)) return;
    setBusyId(user.id);
    const { error } = await supabase.from("admin_users").delete().eq("id", user.id);
    setBusyId(null);
    if (error) {
      toast.error(error.code === "42501" ? "No tienes permisos para eliminar usuarios." : error.message);
      return;
    }
    toast.success(`Usuario ${user.email} eliminado.`);
    load();
  };

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="admin-head" style={{ marginBottom: 0 }}>
        <div>
          <h2>Usuarios</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Controla quién puede acceder al panel de administración con Google o correo electrónico.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={copyAccessLink}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Enlace copiado" : "Copiar enlace de acceso"}
        </button>
      </div>

      {missingTable && (
        <div className="form-error" role="alert">
          La tabla <code>admin_users</code> aún no existe en Supabase. Ejecuta{" "}
          <code>supabase/admin_users.sql</code> en el SQL Editor de Supabase para activar el control de acceso.
        </div>
      )}

      {canManage ? (
        <form className="panel" onSubmit={handleInvite} noValidate>
          <div className="admin-head" style={{ marginBottom: 0 }}>
            <h3 style={{ fontSize: 20 }}>Invitar nuevo usuario</h3>
          </div>

          {inviteError && (
            <div className="form-error" role="alert">
              {inviteError}
            </div>
          )}

          <div className="form-grid">
            <div className="field">
              <label htmlFor="usr-name">Nombre</label>
              <input
                id="usr-name"
                className="input"
                maxLength={120}
                placeholder="Ej. María López"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={missingTable || inviteBusy}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="usr-email">Correo electrónico</label>
              <input
                id="usr-email"
                className="input"
                type="email"
                maxLength={254}
                placeholder="colaborador@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={missingTable || inviteBusy}
                required
              />
            </div>

            <div className="field full">
              <label htmlFor="usr-role">Rol</label>
              <select
                id="usr-role"
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                disabled={missingTable || inviteBusy}
              >
                <option value="editor">Editor - subir productos y contenido</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary" disabled={missingTable || inviteBusy}>
              {inviteBusy ? (
                <>
                  <Loader2 size={15} className="spin" /> Invitando...
                </>
              ) : (
                <>
                  <UserPlus size={15} /> Invitar usuario
                </>
              )}
            </button>
          </div>

          {lastInvited && (
            <div className="invite-link-box" role="status">
              <div style={{ display: "grid", gap: 4 }}>
                <strong>Invitación lista para {lastInvited.full_name}</strong>
                <span className="muted" style={{ fontSize: 13 }}>
                  Comparte este enlace por WhatsApp para que ingrese con <strong>{lastInvited.email}</strong> (Google o correo):
                </span>
                <code className="invite-link-box__url">{ACCESS_URL}</code>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={copyAccessLink}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? "Enlace copiado" : "Copiar enlace de acceso"}
              </button>
            </div>
          )}
        </form>
      ) : (
        <div className="panel" style={{ padding: 18 }}>
          <p className="muted" style={{ fontSize: 13.5 }}>
            Solo el Propietario o un Administrador puede invitar usuarios, cambiar roles o desactivar cuentas.
          </p>
        </div>
      )}

      {loading ? (
        <div className="admin-skeletons">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="admin-skeleton-row" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="empty">
          <h3>Sin usuarios registrados</h3>
          <p>
            Ejecuta <code>supabase/admin_users.sql</code> en Supabase para crear el propietario inicial e invitar colaboradores.
          </p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Estado</th>
                <th style={{ textAlign: "right" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => {
                const isBusy = busyId === u.id;
                const isSelf = u.email === currentUser?.email;
                const isOwner = u.role === "owner";
                return (
                  <tr key={u.id} style={{ opacity: isBusy ? 0.6 : 1 }}>
                    <td>
                      <div style={{ display: "grid", gap: 2 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <strong>{u.full_name || "Sin nombre"}</strong>
                          {isSelf && <span className="users-self-tag">Tú</span>}
                        </div>
                        <small className="muted" style={{ fontSize: 11.5 }}>
                          {formatLastAccess(u.last_sign_in_at)}
                        </small>
                      </div>
                    </td>
                    <td>
                      <span>{u.email}</span>
                    </td>
                    <td>
                      <span className={`role-badge role-badge--${u.role}`}>
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td>
                      <span className={`pill-state ${statusClass(u.status)}`}>
                        {STATUS_LABELS[u.status] || u.status}
                      </span>
                    </td>
                    <td>
                      <div className="actions">
                        {isOwner ? (
                          <span className="users-protected">
                            <ShieldCheck size={14} aria-hidden="true" /> Protegido
                          </span>
                        ) : isSelf ? (
                          <span className="muted" style={{ fontSize: 12 }}>
                            Tu cuenta
                          </span>
                        ) : canManage ? (
                          <>
                            <select
                              className="select users-role-select"
                              aria-label={`Cambiar rol de ${u.email}`}
                              value={u.role}
                              onChange={(e) => handleRoleChange(u, e.target.value)}
                              disabled={isBusy}
                            >
                              <option value="editor">Editor</option>
                              <option value="admin">Administrador</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleToggleStatus(u)}
                              disabled={isBusy}
                            >
                              {u.status === "disabled" ? "Activar" : "Desactivar"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              aria-label={`Eliminar a ${u.email}`}
                              onClick={() => handleDelete(u)}
                              disabled={isBusy}
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        ) : (
                          <span className="muted">—</span>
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
    </div>
  );
}
