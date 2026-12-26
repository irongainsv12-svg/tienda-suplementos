import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { fallbackProducts, fallbackPlans, fallbackSettings } from "../data/fallbackData";
import { DEPARTAMENTOS, logVisitorLocation } from "../lib/locations";
import { trackEvent } from "../lib/analytics";

const StoreContext = createContext(null);
const DEPT_KEY = "irongain_user_dept_v1";
const DISMISS_KEY = "irongain_loc_dismissed_v1";

function readSavedDept() {
  try {
    const v = localStorage.getItem(DEPT_KEY) || "";
    return DEPARTAMENTOS.includes(v) ? v : "";
  } catch {
    return "";
  }
}

function normalizeProduct(p) {
  return {
    ...p,
    price: Number(p.price) || 0,
    price_outside:
      p.price_outside === null || p.price_outside === undefined || p.price_outside === ""
        ? null
        : Number(p.price_outside),
    compare_at_price: p.compare_at_price === null || p.compare_at_price === undefined ? null : Number(p.compare_at_price),
    shipping_fee_outside:
      p.shipping_fee_outside === null || p.shipping_fee_outside === undefined || p.shipping_fee_outside === ""
        ? null
        : Number(p.shipping_fee_outside),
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

  const [userDepartment, setUserDepartmentState] = useState(readSavedDept);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  useEffect(() => {
    if (userDepartment) return;
    if (typeof window === "undefined") return;
    if (window.location.pathname.startsWith("/admin")) return;
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* noop */
    }
    const t = setTimeout(() => setLocationModalOpen(true), 450);
    return () => clearTimeout(t);
  }, [userDepartment]);

  const selectUserDepartment = useCallback((dept, source = "manual", { log = true } = {}) => {
    const valid = DEPARTAMENTOS.includes(dept) ? dept : "";
    if (!valid) return;
    setUserDepartmentState(valid);
    try {
      localStorage.setItem(DEPT_KEY, valid);
    } catch {
      /* noop */
    }
    if (log) {
      logVisitorLocation(valid, source);
      trackEvent("select_department", { department: valid, source });
    }
  }, []);

  const closeLocationModal = useCallback(() => {
    setLocationModalOpen(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* noop */
    }
  }, []);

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
    () => ({
      products,
      plans,
      sections,
      settings,
      loading,
      usingFallback,
      connectionError,
      reload: load,
      userDepartment,
      selectUserDepartment,
      locationModalOpen,
      openLocationModal: () => setLocationModalOpen(true),
      closeLocationModal,
    }),
    [
      products,
      plans,
      sections,
      settings,
      loading,
      usingFallback,
      connectionError,
      load,
      userDepartment,
      selectUserDepartment,
      locationModalOpen,
      closeLocationModal,
    ]
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore debe usarse dentro de StoreProvider");
  return ctx;
}
