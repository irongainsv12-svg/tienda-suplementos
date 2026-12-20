import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const looksValid =
  typeof url === "string" &&
  /^https:\/\/.+\..+/.test(url) &&
  !url.includes("TU-PROYECTO") &&
  typeof anonKey === "string" &&
  anonKey.length > 20 &&
  anonKey !== "tu-anon-key";

export const isSupabaseConfigured = looksValid;

// Si no hay variables de entorno, la tienda funciona con src/data/fallbackData.js
export const supabase = looksValid
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;

export const STORAGE_BUCKET = "store-images";
