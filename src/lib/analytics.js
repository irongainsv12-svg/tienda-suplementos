import { supabase } from "./supabase";
import { cleanText } from "./sanitize";

const SESSION_KEY = "irongain_sid_v1";
const SEEN_KEY = "irongain_seen_v1";
const LOCAL_EVENTS_KEY = "irongain_local_events_v1";
const GA4_RE = /^G-[A-Z0-9]{6,15}$/;
const SUPABASE_EVENT_TYPES = new Set(["page_view", "product_view", "add_to_cart", "whatsapp_click"]);

function getSessionInfo() {
  try {
    let sid = localStorage.getItem(SESSION_KEY);
    const seen = localStorage.getItem(SEEN_KEY);
    const now = Date.now();
    let isReturning = false;

    if (!sid) {
      sid = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `s_${now}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(SESSION_KEY, sid);
      localStorage.setItem(SEEN_KEY, String(now));
    } else if (seen) {
      // Recurrente si su primera visita registrada fue hace más de 30 minutos
      isReturning = now - Number(seen) > 30 * 60 * 1000;
    } else {
      localStorage.setItem(SEEN_KEY, String(now));
    }

    return { session_id: sid.slice(0, 80), is_returning: isReturning };
  } catch {
    return { session_id: "anon", is_returning: false };
  }
}

export function getDeviceType() {
  if (typeof window === "undefined") return "desktop";
  return window.innerWidth <= 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || "")
    ? "mobile"
    : "desktop";
}

function saveLocalEvent(ev) {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list.slice(-199) : [];
    next.push({ ...ev, created_at: new Date().toISOString() });
    localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }
}

export function getLocalEvents() {
  try {
    const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function initGA4(ga4Id) {
  const envId = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env.VITE_GA_MEASUREMENT_ID : "";
  const id = String(ga4Id || envId || "").trim().toUpperCase();
  if (!GA4_RE.test(id) || typeof document === "undefined") return;
  if (document.getElementById("ig-ga4-script")) return;

  const s = document.createElement("script");
  s.id = "ig-ga4-script";
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }
  window.gtag("js", new Date());
  window.gtag("config", id, { send_page_view: false });
}

export async function trackEvent(eventName, params = {}) {
  const currentPath = cleanText(params?.path || (typeof window !== "undefined" ? window.location.pathname : "/"), 200) || "/";
  // No contaminar métricas públicas con rutas internas del panel /admin
  if (currentPath.startsWith("/admin")) return;

  const { product, meta, ...restParams } = params && typeof params === "object" ? params : {};
  const dataLayerParams = {
    ...restParams,
    ...(meta && typeof meta === "object" ? meta : {}),
    page_path: currentPath,
    ...(product?.id ? { item_id: cleanText(String(product.id), 80) } : {}),
    ...(product?.name
      ? { item_name: cleanText(`${product.brand ? product.brand + " " : ""}${product.name}`, 160) }
      : {}),
  };

  if (typeof window !== "undefined") {
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: eventName, ...dataLayerParams });
      if (typeof window.gtag === "function") {
        window.gtag("event", eventName, dataLayerParams);
      }
    } catch {
      /* noop */
    }
  }

  if (!SUPABASE_EVENT_TYPES.has(eventName)) return;

  const { session_id, is_returning } = getSessionInfo();
  const payload = {
    event_type: eventName,
    session_id,
    is_returning,
    path: currentPath,
    device_type: getDeviceType(),
    product_id: product?.id ? cleanText(String(product.id), 80) : null,
    product_name: product?.name ? cleanText(`${product.brand ? product.brand + " " : ""}${product.name}`, 160) : null,
    meta: meta && typeof meta === "object" ? meta : {},
  };

  saveLocalEvent(payload);

  if (!supabase) return;
  try {
    await supabase.from("analytics_events").insert(payload);
  } catch {
    /* silencioso para no afectar la navegación */
  }
}
