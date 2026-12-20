import { useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { isValidEmail } from "../lib/sanitize";
import ProductsAdmin from "./ProductsAdmin";
import PlansAdmin from "./PlansAdmin";
import SettingsAdmin from "./SettingsAdmin";
import { Link } from "react-router-dom";

const TABS = [
  { id: "products", label: "Productos" },
  { id: "plans", label: "Planes del gimnasio" },
  { id: "settings", label: "Configuración" },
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
          <li>Crea un proyecto en Supabase y ejecuta <code>supabase/schema.sql</code> en el SQL Editor.</li>
          <li>Crea tu usuario en Authentication &gt; Users y desactiva el registro público.</li>
          <li>Copia <code>.env.example</code> a <code>.env</code> con tu URL y anon key, y reinicia.</li>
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
      // Mensaje genérico: no revela si el correo existe.
      setError("Correo o contraseña incorrectos.");
    }
  };

  return (
    <div className="login">
      <form className="login__box" onSubmit={submit} noValidate>
        <div>
          <div className="logo">
            IRONGAIN <span>SV</span>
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
  const [tab, setTab] = useState("products");

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => setSession(s || null));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!isSupabaseConfigured) return <NotConfigured />;
  if (session === undefined) return <div className="login muted">Cargando...</div>;
  if (!session) return <Login />;

  return (
    <div className="admin">
      <div className="admin__top">
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <div className="logo" style={{ fontSize: 22 }}>
            IRONGAIN <span>SV</span>
          </div>
          <span className="muted" style={{ fontSize: 13 }}>
            {session.user.email}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link to="/" className="btn btn-outline btn-sm">
            Ver tienda
          </Link>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => supabase.auth.signOut()}>
            Cerrar sesión
          </button>
        </div>
      </div>
      <div className="admin__tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="admin__main">
        {tab === "products" && <ProductsAdmin />}
        {tab === "plans" && <PlansAdmin />}
        {tab === "settings" && <SettingsAdmin />}
      </div>
    </div>
  );
}
