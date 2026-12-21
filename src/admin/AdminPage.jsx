import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, Package, Dumbbell, Settings, LayoutGrid, Layers, LogOut, ExternalLink, Menu, X } from "lucide-react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { isValidEmail } from "../lib/sanitize";
import AnalyticsAdmin from "./AnalyticsAdmin";
import ProductsAdmin from "./ProductsAdmin";
import PlansAdmin from "./PlansAdmin";
import SettingsAdmin from "./SettingsAdmin";
import HomeCategoriesAdmin from "./HomeCategoriesAdmin";
import SectionsAdmin from "./SectionsAdmin";

const NAV_ITEMS = [
  { id: "analytics", label: "Resumen / Analíticas", icon: BarChart3 },
  { id: "sections", label: "Secciones del catálogo", icon: Layers },
  { id: "products", label: "Productos", icon: Package },
  { id: "home", label: "Página principal", icon: LayoutGrid },
  { id: "plans", label: "Planes del Gym", icon: Dumbbell },
  { id: "settings", label: "Configuración", icon: Settings },
];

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
            Crea un proyecto en Supabase y ejecuta <code>supabase/schema.sql</code> y <code>supabase/analytics.sql</code> en el SQL Editor.
          </li>
          <li>Crea tu usuario en Authentication &gt; Users y desactiva el registro público.</li>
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

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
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
      const n = fails + 1;
      setFails(n);
      if (n >= 5) setLockUntil(Date.now() + 30_000);
      setError("Correo o contraseña incorrectos.");
    }
  };

  return (
    <div className="login">
      <form className="login__box" onSubmit={submit} noValidate>
        <div>
          <div className="logo">
            <img src="/img/logo.jpeg" alt="IronGain SV" className="logo__img logo__img--admin" />
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            Acceso para administración
          </p>
        </div>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="adm-email">Correo</label>
          <input id="adm-email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} required />
        </div>
        <div className="field">
          <label htmlFor="adm-pass">Contraseña</label>
          <input id="adm-pass" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={128} required />
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
          {busy ? "Ingresando..." : "Ingresar"}
        </button>
        <Link to="/" className="link-arrow" style={{ justifySelf: "center" }}>
          Volver a la tienda
        </Link>
      </form>
    </div>
  );
}

export default function AdminPage() {
  useNoIndex();
  const [session, setSession] = useState(undefined);
  const [tab, setTab] = useState("analytics");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => setSession(s || null));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured) return <NotConfigured />;
  if (session === undefined) return <div className="login muted">Cargando...</div>;
  if (!session) return <Login />;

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
          <span>{session.user.email}</span>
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
        </main>
      </div>
    </div>
  );
}
