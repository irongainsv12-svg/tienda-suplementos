import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { cleanText, cleanMultiline, safeUrl, toNumber } from "../lib/sanitize";

const GA4_RE = /^G-[A-Z0-9]{6,15}$/;

function scheduleToText(s) {
  return (Array.isArray(s) ? s : []).map((x) => `${x.days} | ${x.hours}`).join("\n");
}

function parseSchedule(text) {
  const out = [];
  const errors = [];
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line) => {
      const [days, hours] = line.split("|").map((x) => cleanText(x, 80));
      if (!days || !hours) errors.push(`Horario inválido: "${cleanText(line, 40)}". Usa el formato Días | Horas.`);
      else out.push({ days, hours });
    });
  if (out.length > 10) errors.push("Máximo 10 líneas de horario.");
  return { value: out, errors };
}

function normalizeWhatsApp(v) {
  const d = String(v || "").replace(/\D/g, "");
  if (d.length === 8) return "503" + d;
  if (d.length === 11 && d.startsWith("503")) return d;
  return null;
}

export default function SettingsAdmin() {
  const { settings, reload } = useStore();
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setF({
      whatsapp_number: settings.whatsapp_number || "",
      announcement_text: settings.announcement_text || "",
      scheduleText: scheduleToText(settings.schedule),
      address: settings.address || "",
      instagram_url: settings.instagram_url || "",
      maps_url: settings.maps_url || "",
      ga4_id: settings.ga4_id || "",
      outside_santa_ana_fee: String(settings.outside_santa_ana_fee ?? 0),
      shipping_note: settings.shipping_note ?? "Envíos fuera de Santa Ana tienen un costo adicional fijo.",
      shipping_info: settings.shipping_info || "",
    });
  }, [settings]);

  if (!f) return null;
  const set = (k) => (e) => {
    setF((s) => ({ ...s, [k]: e.target.value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = [];
    const wa = normalizeWhatsApp(f.whatsapp_number);
    if (!wa) errs.push("WhatsApp inválido: usa 8 dígitos (7650-5440) o con prefijo 503.");
    const sched = parseSchedule(f.scheduleText);
    errs.push(...sched.errors);
    const insta = safeUrl(f.instagram_url);
    if (f.instagram_url.trim() && (!insta || !/^https:\/\//.test(insta))) errs.push("El enlace de Instagram debe empezar con https://");
    const maps = safeUrl(f.maps_url);
    if (f.maps_url.trim() && (!maps || !/^https:\/\//.test(maps))) errs.push("El enlace de Google Maps debe empezar con https://");
    const ga4 = cleanText(f.ga4_id, 20).toUpperCase();
    if (ga4 && !GA4_RE.test(ga4)) errs.push("ID de Google Analytics 4 inválido (formato: G-XXXXXXXXXX).");
    const outsideFee = toNumber(f.outside_santa_ana_fee, { min: 0, max: 10000 });
    if (outsideFee === null) errs.push("El recargo de envío fuera de Santa Ana es inválido.");
    const address = cleanText(f.address, 200);
    if (!address) errs.push("La dirección es obligatoria.");
    if (errs.length) {
      setErrors(errs);
      toast.error(errs[0]);
      return;
    }
    setErrors([]);
    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({
      id: 1,
      whatsapp_number: wa,
      announcement_text: cleanText(f.announcement_text, 200),
      schedule: sched.value,
      address,
      instagram_url: insta,
      maps_url: maps,
      ga4_id: ga4,
      outside_santa_ana_fee: outsideFee,
      shipping_note: cleanText(f.shipping_note, 240),
      shipping_info: cleanMultiline(f.shipping_info, 1000),
    });
    setBusy(false);
    if (error) {
      const msg = error.message?.includes("outside_santa_ana_fee")
        ? "Falta ejecutar supabase/shipping_settings.sql en el SQL Editor de Supabase."
        : `Error al guardar: ${error.message}`;
      toast.error(msg);
      return setErrors([msg]);
    }
    toast.success("Configuración guardada.");
    reload();
  };

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="admin-head" style={{ margin: 0 }}>
        <h2>Configuración general</h2>
      </div>
      {errors.length > 0 && (
        <div className="form-error" role="alert">
          <ul style={{ paddingLeft: 16, margin: 0, listStyle: "disc" }}>
            {errors.map((er) => (
              <li key={er}>{er}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="st-wa">Número de WhatsApp</label>
          <input id="st-wa" className="input" inputMode="tel" value={f.whatsapp_number} onChange={set("whatsapp_number")} />
          <small>Se usa en todos los botones de pedido. Ejemplo: 7650-5440.</small>
        </div>
        <div className="field">
          <label htmlFor="st-ann">Texto de la barra superior</label>
          <input id="st-ann" className="input" maxLength={200} value={f.announcement_text} onChange={set("announcement_text")} />
          <small>Déjalo vacío para ocultar la barra.</small>
        </div>
        <div className="field full">
          <label htmlFor="st-sched">Horarios (una línea por horario)</label>
          <textarea id="st-sched" className="textarea" rows={4} value={f.scheduleText} onChange={set("scheduleText")} placeholder={"Lunes a viernes | 5:00 a.m. - 9:00 p.m.\nSábado | 6:00 a.m. - 6:00 p.m."} />
          <small>Formato: Días | Horas.</small>
        </div>
        <div className="field full">
          <label htmlFor="st-addr">Dirección</label>
          <input id="st-addr" className="input" maxLength={200} value={f.address} onChange={set("address")} />
        </div>
        <div className="field">
          <label htmlFor="st-ig">Enlace de Instagram</label>
          <input id="st-ig" className="input" type="url" value={f.instagram_url} onChange={set("instagram_url")} />
        </div>
        <div className="field">
          <label htmlFor="st-maps">Enlace de Google Maps</label>
          <input id="st-maps" className="input" type="url" value={f.maps_url} onChange={set("maps_url")} />
        </div>
        <div className="field full">
          <label htmlFor="st-ga4">ID de Google Analytics 4 (opcional)</label>
          <input id="st-ga4" className="input" maxLength={20} placeholder="G-XXXXXXXXXX" value={f.ga4_id} onChange={set("ga4_id")} />
          <small>Al guardarlo aquí se activa automáticamente en la tienda pública (requiere haber ejecutado supabase/analytics.sql).</small>
        </div>

        <div className="field full" style={{ borderTop: "1px solid var(--line)", paddingTop: 18, marginTop: 6 }}>
          <h3 style={{ fontSize: 18, color: "var(--gold)" }}>Envíos y recargo fuera de Santa Ana</h3>
        </div>
        <div className="field">
          <label htmlFor="st-fee">Costo fijo fuera de Santa Ana (USD)</label>
          <input id="st-fee" className="input" inputMode="decimal" value={f.outside_santa_ana_fee} onChange={set("outside_santa_ana_fee")} placeholder="0.00" />
          <small>Por defecto $0.00 (Envío gratis). Pon un monto mayor a 0 si deseas cobrar tarifa general.</small>
        </div>
        <div className="field">
          <label htmlFor="st-snote">Nota de envío (opcional)</label>
          <input id="st-snote" className="input" maxLength={240} value={f.shipping_note} onChange={set("shipping_note")} placeholder="Envíos fuera de Santa Ana tienen un costo adicional fijo." />
        </div>

        <div className="field full">
          <label htmlFor="st-ship">Información de envíos (acordeón de producto)</label>
          <textarea id="st-ship" className="textarea" rows={4} maxLength={1000} value={f.shipping_info} onChange={set("shipping_info")} />
        </div>
      </div>
      <div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={15} className="spin" /> Guardando...
            </>
          ) : (
            "Guardar configuración"
          )}
        </button>
      </div>
    </form>
  );
}
