import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Package, Dumbbell, Settings, LayoutGrid, Layers, Users, LogOut, ExternalLink, Menu, X, Eye, EyeOff, Loader2 } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { cleanText, isValidEmail } from "../lib/sanitize";
import { GoogleIcon } from "../components/Icons";
import AnalyticsAdmin from "./AnalyticsAdmin";
import ProductsAdmin from "./ProductsAdmin";
import PlansAdmin from "./PlansAdmin";
import SettingsAdmin from "./SettingsAdmin";
import HomeCategoriesAdmin from "./HomeCategoriesAdmin";
import SectionsAdmin from "./SectionsAdmin";
import UsersAdmin from "./UsersAdmin";

const NAV_ITEMS = [
  { id: "analytics", label: "Resumen / Analíticas", icon: BarChart3 },
  { id: "sections", label: "Secciones del catálogo", icon: Layers },
  { id: "products", label: "Productos", icon: Package },
  { id: "home", label: "Página principal", icon: LayoutGrid },
  { id: "plans", label: "Planes del Gym", icon: Dumbbell },
  { id: "settings", label: "Configuración", icon: Settings },
  { id: "users", label: "Usuarios", icon: Users },
];

const NO_ACCESS_MSG = "Tu cuenta no tiene acceso al panel de IronGain SV. Pide al administrador que te invite.";

const ROLE_LABELS = {
  owner: "Propietario",
  admin: "Administrador",
  editor: "Editor",
};

function useNoIndex() {
  useEffect(() => {
    document.title = "Administración | IronGain SV";
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
}

function NotConfigured() {
  return (
    <div className="login">
      <div className="login__box" style={{ width: "min(560px,100%)" }}>
        <h1 style={{ fontSize: 28 }}>Panel de administración</h1>
        <p className="muted">
          Supabase no está configurado, por lo que la tienda funciona con datos de ejemplo y no hay nada que administrar todavía.
        </p>
        <ol className="muted" style={{ paddingLeft: 18, display: "grid", gap: 6, margin: 0 }}>
          <li>
            Crea un proyecto en Supabase y ejecuta <code>supabase/schema.sql</code>, <code>supabase/analytics.sql</code> y{" "}
            <code>supabase/admin_users.sql</code> en el SQL Editor.
          </li>
          <li>Crea tu usuario en Authentication &gt; Users o habilita Google OAuth.</li>
          <li>
            Copia <code>.env.example</code> a <code>.env</code> con tu URL y anon key, y reinicia.
          </li>
        </ol>
        <Link to="/" className="btn btn-outline">
          Volver a la tienda
        </Link>
      </div>
    </div>
  );
}

function Login({ externalError, onClearExternalError }) {
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setError("");
    setInfo("");
    onClearExternalError();
  };

  const handleGoogle = async () => {
    setError("");
    setInfo("");
    onClearExternalError();
    setGoogleBusy(true);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/admin" },
    });
    if (err) {
      setGoogleBusy(false);
      setError("No se pudo iniciar sesión con Google. Verifica la configuración del proveedor en Supabase.");
    }
  };

  const submitLogin = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    onClearExternalError();
    if (Date.now() < lockUntil) {
      setError("Demasiados intentos. Espera unos segundos.");
      return;
    }
    const em = email.trim().toLowerCase();
    if (!isValidEmail(em) || em.length > 254) return setError("Ingresa un correo válido.");
    if (password.length < 6 || password.length > 128) return setError("La contraseña debe tener entre 6 y 128 caracteres.");
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: em, password });
    setBusy(false);
    if (err) {
      const msg = String(err.message || "").toLowerCase();
      if (msg.includes("email not confirmed")) {
        setError("Confirma tu correo electrónico antes de iniciar sesión.");
        return;
      }
      const n = fails + 1;
      setFails(n);
      if (n >= 5) setLockUntil(Date.now() + 30_000);
      setError("Correo o contraseña incorrectos.");
    }
  };

  const submitSignup = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    onClearExternalError();
    const name = cleanText(fullName, 120);
    const em = email.trim().toLowerCase();
    if (!name) return setError("Ingresa tu nombre completo.");
    if (!isValidEmail(em) || em.length > 254) return setError("Ingresa un correo válido.");
    if (password.length < 6 || password.length > 128) return setError("La contraseña debe tener al menos 6 caracteres.");
    if (password !== confirmPassword) return setError("Las contraseñas no coinciden.");

    setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({
      email: em,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: window.location.origin + "/admin",
      },
    });
    setBusy(false);

    if (err) {
      const msg = String(err.message || "").toLowerCase();
      if (msg.includes("already registered") || msg.includes("already exists")) {
        setError("Este correo ya tiene una cuenta registrada. Usa la pestaña Iniciar sesión.");
      } else if (msg.includes("signup") && msg.includes("disabled")) {
        setError("El registro por correo está deshabilitado en Supabase. Usa Google o pide acceso al administrador.");
      } else {
        setError(err.message || "No se pudo crear la cuenta.");
      }
      return;
    }

    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setError("Este correo ya tiene una cuenta registrada. Usa la pestaña Iniciar sesión.");
      return;
    }

    if (!data?.session) {
      setInfo(
        "Cuenta creada. Revisa tu correo para confirmar tu cuenta y luego inicia sesión. Recuerda que tu correo debe estar invitado por un administrador."
      );
      setPassword("");
      setConfirmPassword("");
    }
  };

  const activeError = error || externalError;

  return (
    <div className="login">
      <div className="login__box">
        <div>
          <div className="logo">
            <img src="/img/logo.jpeg" alt="IronGain SV" className="logo__img logo__img--admin" />
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            Acceso para administración
          </p>
        </div>

        <div className="login-tabs" role="tablist" aria-label="Tipo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={`login-tab ${mode === "login" ? "on" : ""}`}
            onClick={() => switchMode("login")}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={`login-tab ${mode === "signup" ? "on" : ""}`}
            onClick={() => switchMode("signup")}
          >
            Crear cuenta
          </button>
        </div>

        {activeError && (
          <div className="form-error" role="alert">
            {activeError}
          </div>
        )}
        {info && (
          <div className="form-ok" role="status">
            {info}
          </div>
        )}

        <button type="button" className="btn btn-google btn-block" onClick={handleGoogle} disabled={busy || googleBusy}>
          {googleBusy ? <Loader2 size={16} className="spin" /> : <GoogleIcon width="18" height="18" />}
          {googleBusy ? "Redirigiendo a Google..." : "Continuar con Google"}
        </button>

        <div className="login-divider">
          <span>o con correo</span>
        </div>

        <form onSubmit={mode === "login" ? submitLogin : submitSignup} style={{ display: "grid", gap: 14 }} noValidate>
          {mode === "signup" && (
            <div className="field">
              <label htmlFor="adm-name">Nombre completo</label>
              <input
                id="adm-name"
                className="input"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={120}
                placeholder="Tu nombre completo"
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="adm-email">Correo electrónico</label>
            <input
              id="adm-email"
              className="input"
              type="email"
              autoComplete={mode === "login" ? "username" : "email"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              placeholder="tu@correo.com"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="adm-pass">Contraseña</label>
            <div className="input-pass">
              <input
                id="adm-pass"
                className="input"
                type={showPass ? "text" : "password"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={128}
                placeholder={mode === "signup" ? "Mínimo 6 caracteres" : ""}
                required
              />
              <button
                type="button"
                className="input-pass__toggle"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}
              >
                {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {mode === "signup" && (
            <div className="field">
              <label htmlFor="adm-pass-confirm">Confirmar contraseña</label>
              <div className="input-pass">
                <input
                  id="adm-pass-confirm"
                  className="input"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  maxLength={128}
                  placeholder="Repite tu contraseña"
                  required
                />
                <button
                  type="button"
                  className="input-pass__toggle"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? "Ocultar confirmación de contraseña" : "Mostrar confirmación de contraseña"}
                >
                  {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          )}

          <button className="btn btn-primary btn-block" type="submit" disabled={busy || googleBusy}>
            {busy ? (
              <>
                <Loader2 size={15} className="spin" /> {mode === "login" ? "Ingresando..." : "Creando cuenta..."}
              </>
            ) : mode === "login" ? (
              "Ingresar"
            ) : (
              "Crear cuenta"
            )}
          </button>
        </form>

        <Link to="/" className="link-arrow" style={{ justifySelf: "center" }}>
          Volver a la tienda
        </Link>
      </div>
    </div>
  );
}

export default function AdminPage() {
  useNoIndex();
  const [session, setSession] = useState(undefined);
  const [adminUser, setAdminUser] = useState(null);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [authError, setAuthError] = useState("");
  const [tab, setTab] = useState("analytics");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const search = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const errDesc = search.get("error_description") || hash.get("error_description");
    if (errDesc) {
      setAuthError(errDesc);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSession(s || null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id || "";
  const userEmail = (session?.user?.email || "").trim().toLowerCase();

  useEffect(() => {
    if (!supabase) return undefined;
    if (!session || !userId || !userEmail) {
      setAdminUser(null);
      setCheckingAccess(false);
      return undefined;
    }

    let cancelled = false;
    setCheckingAccess(true);

    (async () => {
      const { data: row, error } = await supabase
        .from("admin_users")
        .select("*")
        .eq("email", userEmail)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        const isMissing = error.code === "42P01" || error.message?.includes("admin_users");
        await supabase.auth.signOut();
        if (cancelled) return;
        setAdminUser(null);
        setAuthError(
          isMissing
            ? "La tabla admin_users aún no existe en Supabase. Ejecuta supabase/admin_users.sql en el SQL Editor."
            : "No se pudo verificar tu acceso. Intenta nuevamente."
        );
        setCheckingAccess(false);
        return;
      }

      if (!row || row.status === "disabled") {
        await supabase.auth.signOut();
        if (cancelled) return;
        setAdminUser(null);
        setAuthError(NO_ACCESS_MSG);
        setCheckingAccess(false);
        return;
      }

      const patch = {
        status: "active",
        last_sign_in_at: new Date().toISOString(),
      };
      const metaName = cleanText(
        session.user.user_metadata?.full_name || session.user.user_metadata?.name || "",
        120
      );
      if ((!row.full_name || !row.full_name.trim()) && metaName) {
        patch.full_name = metaName;
      }

      const { data: updated } = await supabase
        .from("admin_users")
        .update(patch)
        .eq("id", row.id)
        .select("*")
        .maybeSingle();

      if (cancelled) return;
      setAuthError("");
      setAdminUser(updated || { ...row, ...patch });
      setCheckingAccess(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [session, userId, userEmail]);

  if (!isSupabaseConfigured) return <NotConfigured />;
  if (session === undefined || (session && checkingAccess && !adminUser)) {
    return <div className="login muted">{session === undefined ? "Cargando..." : "Verificando acceso..."}</div>;
  }
  if (!session || !adminUser) {
    return <Login externalError={authError} onClearExternalError={() => setAuthError("")} />;
  }

  const selectTab = (id) => {
    setTab(id);
    setSidebarOpen(false);
  };

  return (
    <div className="admin-shell">
      {sidebarOpen && <div className="admin-backdrop" onClick={() => setSidebarOpen(false)} />}

      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`} aria-label="Menú de administración">
        <div className="admin-sidebar__brand">
          <Link to="/" className="logo" aria-label="IronGain SV">
            <img src="/img/logo.jpeg" alt="IronGain SV" className="logo__img" />
          </Link>
          <button type="button" className="icon-btn admin-sidebar__close" aria-label="Cerrar menú" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <div className="admin-sidebar__user">
          <small>Sesión activa</small>
          <span>{adminUser.full_name || session.user.email}</span>
          {adminUser.full_name && (
            <small style={{ textTransform: "none", letterSpacing: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {session.user.email}
            </small>
          )}
          <span className={`role-badge role-badge--${adminUser.role} admin-sidebar__role`}>
            {ROLE_LABELS[adminUser.role] || adminUser.role}
          </span>
        </div>

        <nav className="admin-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`admin-nav__item ${tab === item.id ? "on" : ""}`}
                onClick={() => selectTab(item.id)}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar__foot">
          <Link to="/" className="btn btn-outline btn-sm btn-block">
            <ExternalLink size={14} /> Ver tienda
          </Link>
          <button type="button" className="btn btn-outline btn-sm btn-block" onClick={() => supabase.auth.signOut()}>
            <LogOut size={14} /> Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="admin-content">
        <header className="admin-mobile-bar">
          <button type="button" className="icon-btn" aria-label="Abrir menú" onClick={() => setSidebarOpen(true)}>
            <Menu size={20} />
          </button>
          <div className="logo">
            <img src="/img/logo.jpeg" alt="IronGain SV" className="logo__img logo__img--sm" />
          </div>
          <Link to="/" className="btn btn-outline btn-sm">
            Tienda
          </Link>
        </header>

        <main className="admin__main">
          {tab === "analytics" && <AnalyticsAdmin onGoProducts={() => selectTab("products")} />}
          {tab === "sections" && <SectionsAdmin />}
          {tab === "products" && <ProductsAdmin />}
          {tab === "home" && <HomeCategoriesAdmin />}
          {tab === "plans" && <PlansAdmin />}
          {tab === "settings" && <SettingsAdmin />}
          {tab === "users" && <UsersAdmin currentUser={adminUser} />}
        </main>
      </div>
    </div>
  );
}
