import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { fallbackProducts, fallbackPlans, fallbackSettings } from "../data/fallbackData";

const StoreContext = createContext(null);

function normalizeProduct(p) {
  return {
    ...p,
    price: Number(p.price) || 0,
    compare_at_price: p.compare_at_price === null || p.compare_at_price === undefined ? null : Number(p.compare_at_price),
    stock: Number(p.stock) || 0,
    section_slug: p.section_slug || "",
    specs: p.specs && typeof p.specs === "object" && !Array.isArray(p.specs) ? p.specs : {},
    variants: Array.isArray(p.variants) ? p.variants : [],
    images: Array.isArray(p.images) ? p.images.filter(Boolean) : [],
  };
}

export function StoreProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [plans, setPlans] = useState([]);
  const [sections, setSections] = useState([]);
  const [settings, setSettings] = useState(fallbackSettings);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(!isSupabaseConfigured);
  const [connectionError, setConnectionError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    if (!supabase) {
      setProducts(fallbackProducts.map(normalizeProduct));
      setPlans(fallbackPlans);
      setSections([]);
      setSettings(fallbackSettings);
      setUsingFallback(true);
      setConnectionError(false);
      setLoading(false);
      return;
    }
    try {
      const [prod, pl, st, sec] = await Promise.all([
        supabase.from("products").select("*").eq("is_active", true).order("created_at", { ascending: false }),
        supabase.from("gym_plans").select("*").eq("is_active", true).order("sort_order", { ascending: true }),
        supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
        supabase.from("catalog_sections").select("*").eq("is_active", true).order("sort_order", { ascending: true }),
      ]);
      if (prod.error) throw prod.error;
      if (pl.error) throw pl.error;
      if (st.error) throw st.error;
      setProducts((prod.data || []).map(normalizeProduct));
      setPlans(pl.data || []);
      // Si catalog_sections aún no existe en SQL, no rompe la tienda
      setSections(!sec.error && Array.isArray(sec.data) ? sec.data : []);
      setSettings(st.data ? { ...fallbackSettings, ...st.data } : fallbackSettings);
      setUsingFallback(false);
      setConnectionError(false);
    } catch (err) {
      console.warn("[IronGain] No se pudo leer Supabase, usando datos de ejemplo:", err?.message || err);
      setProducts(fallbackProducts.map(normalizeProduct));
      setPlans(fallbackPlans);
      setSections([]);
      setSettings(fallbackSettings);
      setUsingFallback(true);
      setConnectionError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(
    () => ({ products, plans, sections, settings, loading, usingFallback, connectionError, reload: load }),
    [products, plans, sections, settings, loading, usingFallback, connectionError, load]
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore debe usarse dentro de StoreProvider");
  return ctx;
}
