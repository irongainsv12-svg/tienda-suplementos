// Utilidades de validacion y sanitizacion. React ya escapa el HTML al renderizar;
// aqui se limpia lo que se guarda en la base de datos o se coloca en enlaces.

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;

export function cleanText(value, max = 200) {
  return String(value ?? "")
    .replace(CONTROL_CHARS, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function cleanMultiline(value, max = 2000) {
  return String(value ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARS, "")
    .replace(/[<>]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

export function toNumber(value, { min = 0, max = 1_000_000, decimals = 2 } = {}) {
  const n = Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const clamped = Math.min(Math.max(n, min), max);
  const f = 10 ** decimals;
  return Math.round(clamped * f) / f;
}

export function toInt(value, { min = 0, max = 1_000_000 } = {}) {
  const n = toNumber(value, { min, max, decimals: 0 });
  return n === null ? null : Math.trunc(n);
}

export function slugify(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Solo se aceptan URLs https o rutas locales (/img/...). Bloquea javascript:, data:, etc.
export function safeUrl(value) {
  const v = String(value ?? "").trim();
  if (!v) return "";
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

export function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v ?? "").trim());
}
