import { supabase } from "./supabase";
import { cleanText } from "./sanitize";

export const DEPARTAMENTOS = [
  "Ahuachapán",
  "Cabañas",
  "Chalatenango",
  "Cuscatlán",
  "La Libertad",
  "La Paz",
  "La Unión",
  "Morazán",
  "San Miguel",
  "San Salvador",
  "San Vicente",
  "Santa Ana",
  "Sonsonate",
  "Usulután",
];

const LOCAL_LOCS_KEY = "irongain_visitor_locs_v1";

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function normalizeDepartment(raw) {
  const n = norm(raw);
  if (!n) return "";
  return DEPARTAMENTOS.find((d) => {
    const dn = norm(d);
    return n === dn || n.includes(dn);
  }) || "";
}

export function geolocationErrorMessage(err) {
  if (!err) return "No pudimos obtener tu ubicación en este momento. Elige tu departamento abajo.";
  if (err.code === err.PERMISSION_DENIED || err.code === 1) {
    return "Permiso de ubicación bloqueado. Actívalo en el icono del navegador junto a la URL (o en ajustes de tu celular) e intenta de nuevo, o selecciona tu departamento abajo.";
  }
  if (err.code === err.POSITION_UNAVAILABLE || err.code === 2) {
    return "Ubicación no disponible en este momento (señal GPS o red débil). Selecciona tu departamento abajo.";
  }
  if (err.code === err.TIMEOUT || err.code === 3) {
    return "Se agotó el tiempo de espera (10 s) buscando tu ubicación. Intenta de nuevo o elige tu departamento abajo.";
  }
  return "No pudimos obtener tu ubicación en este momento. Elige tu departamento abajo.";
}

export async function reverseGeocodeDepartment(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return "";
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 6500) : null;
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&accept-language=es`;
    const res = await fetch(url, { signal: ctrl?.signal });
    if (!res.ok) return "";
    const data = await res.json();
    const addr = data?.address || {};
    const candidates = [addr.state, addr.region, addr.county, addr.city, addr.town, addr.state_district];
    for (const c of candidates) {
      const match = normalizeDepartment(c);
      if (match) return match;
    }
    return "";
  } catch {
    return "";
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function logVisitorLocation(department, source = "manual") {
  const dept = normalizeDepartment(department) || cleanText(department, 80);
  if (!dept) return;
  const src = source === "gps" || source === "geo_ip" ? source : "manual";

  try {
    const raw = localStorage.getItem(LOCAL_LOCS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list.slice(-199) : [];
    next.push({ department: dept, source: src, created_at: new Date().toISOString() });
    localStorage.setItem(LOCAL_LOCS_KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }

  if (!supabase) return;
  try {
    await supabase.from("visitor_locations").insert({ department: dept, source: src });
  } catch {
    /* silencioso para no bloquear la tienda */
  }
}

export function getLocalVisitorLocations() {
  try {
    const raw = localStorage.getItem(LOCAL_LOCS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/**
 * Calcula el envío total del carrito según departamento y tarifas:
 * - En Santa Ana: $0.00
 * - Fuera de Santa Ana: suma shipping_fee_outside * qty para productos con tarifa específica,
 *   más una vez generalOutsideFee si hay al menos un producto sin tarifa específica.
 */
export function calculateCartShipping(lines, department, generalOutsideFee) {
  if (!department || department === "Santa Ana") {
    return { shippingFee: 0, hasSpecific: false, hasGeneral: false };
  }
  let specificTotal = 0;
  let hasSpecific = false;
  let hasGeneral = false;

  lines.forEach((l) => {
    if (l.unavailable) return;
    const raw = l.product?.shipping_fee_outside;
    if (raw !== null && raw !== undefined && raw !== "" && Number.isFinite(Number(raw))) {
      specificTotal += Math.max(0, Number(raw)) * (Number(l.qty) || 1);
      hasSpecific = true;
    } else {
      hasGeneral = true;
    }
  });

  const generalFee = hasGeneral ? Math.max(0, Number(generalOutsideFee) || 0) : 0;
  const totalFee = Math.round((specificTotal + generalFee) * 100) / 100;
  return { shippingFee: totalFee, hasSpecific, hasGeneral };
}
