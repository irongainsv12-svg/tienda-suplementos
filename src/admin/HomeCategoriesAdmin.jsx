import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, Eye, EyeOff, Loader2, RotateCcw } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { DEFAULT_HOME_CATEGORIES } from "../data/fallbackData";
import { cleanText, safeUrl } from "../lib/sanitize";

function mergeCategories(saved) {
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_HOME_CATEGORIES.map((c) => ({ ...c }));
  }
  const byId = new Map(DEFAULT_HOME_CATEGORIES.map((c) => [c.id, c]));
  const seen = new Set();
  const list = [];

  saved.forEach((item) => {
    if (!item || typeof item !== "object") return;
    const base = byId.get(item.id) || {};
    const id = cleanText(item.id || item.category, 40);
    if (!id || seen.has(id)) return;
    seen.add(id);
    list.push({
      id,
      category: cleanText(item.category || base.category || id, 60),
      label: cleanText(item.label || base.label || item.category, 60),
      to: safeUrl(item.to || base.to) || base.to || "/suplementos",
      default_img: safeUrl(item.default_img || base.default_img) || base.default_img || "/img/tub-white.jpg",
      product_id: cleanText(item.product_id || "", 80),
      visible: item.visible !== false,
      cls: cleanText(item.cls ?? base.cls ?? "", 40),
    });
  });

  DEFAULT_HOME_CATEGORIES.forEach((def) => {
    if (!seen.has(def.id)) list.push({ ...def });
  });
  return list;
}

export default function HomeCategoriesAdmin() {
  const { settings, products: storeProducts, reload } = useStore();
  const [items, setItems] = useState(() => mergeCategories(settings.home_categories));
  const [products, setProducts] = useState(storeProducts);
  const [busy, setBusy] = useState(false);

  const loadProducts = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from("products")
      .select("id,name,brand,type,category,images,is_active")
      .order("name", { ascending: true });
    if (data) setProducts(data);
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    setItems(mergeCategories(settings.home_categories));
  }, [settings.home_categories]);

  const updateItem = (idx, patch) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const moveItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const resetDefaults = () => {
    setItems(DEFAULT_HOME_CATEGORIES.map((c) => ({ ...c })));
    toast.info("Categorías restablecidas. Pulsa Guardar para aplicar.");
  };

  const save = async (e) => {
    e.preventDefault();
    const cleaned = items.map((it) => ({
      id: it.id,
      category: cleanText(it.category, 60),
      label: cleanText(it.label, 60) || it.category,
      to: it.to,
      default_img: it.default_img,
      product_id: cleanText(it.product_id, 80),
      visible: !!it.visible,
      cls: it.cls || "",
    }));

    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({ id: 1, home_categories: cleaned });
    setBusy(false);

    if (error) {
      if (error.message?.includes("home_categories")) {
        toast.error("Falta ejecutar supabase/home_categories.sql en el SQL Editor de Supabase.");
      } else {
        toast.error(`Error al guardar: ${error.message}`);
      }
      return;
    }

    toast.success("Categorías de la página principal guardadas.");
    reload();
  };

  return (
    <form className="panel" onSubmit={save} noValidate>
      <div className="admin-head" style={{ margin: 0 }}>
        <div>
          <h2>Categorías de la página principal</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Edita el título, el orden, la visibilidad y el producto que da imagen a cada tarjeta en el inicio.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={resetDefaults} disabled={busy}>
          <RotateCcw size={14} /> Restablecer por defecto
        </button>
      </div>

      <div className="home-cat-list">
        {items.map((item, idx) => {
          const pool = products.filter((p) =>
            item.category === "Maquinaria" ? p.type === "machine" : p.category === item.category
          );
          const selectedProd = pool.find((p) => p.id === item.product_id) || products.find((p) => p.id === item.product_id);
          const previewImg = selectedProd?.images?.[0] || item.default_img;

          return (
            <div key={item.id} className={`home-cat-row ${!item.visible ? "is-hidden" : ""}`}>
              <div className="home-cat-row__thumb">
                <img src={previewImg} alt={item.label} />
                <span>{selectedProd?.images?.[0] ? "Producto" : "Por defecto"}</span>
              </div>

              <div className="home-cat-row__fields">
                <div className="field">
                  <label htmlFor={`hc-lbl-${item.id}`}>Título visible ({item.category})</label>
                  <input
                    id={`hc-lbl-${item.id}`}
                    className="input"
                    maxLength={60}
                    value={item.label}
                    onChange={(e) => updateItem(idx, { label: e.target.value })}
                  />
                </div>

                <div className="field">
                  <label htmlFor={`hc-prod-${item.id}`}>Imagen de portada</label>
                  <select
                    id={`hc-prod-${item.id}`}
                    className="select"
                    value={item.product_id}
                    onChange={(e) => updateItem(idx, { product_id: e.target.value })}
                  >
                    <option value="">Usar imagen por defecto</option>
                    {pool.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.brand} — {p.name}
                        {!p.images?.length ? " (sin foto)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="home-cat-row__actions">
                <div className="home-cat-row__order">
                  <button type="button" className="btn btn-outline btn-sm" aria-label={`Subir ${item.label}`} onClick={() => moveItem(idx, -1)} disabled={idx === 0}>
                    <ArrowUp size={14} />
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" aria-label={`Bajar ${item.label}`} onClick={() => moveItem(idx, 1)} disabled={idx === items.length - 1}>
                    <ArrowDown size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={item.visible}
                  aria-label={item.visible ? `Ocultar ${item.label}` : `Mostrar ${item.label}`}
                  className={`switch ${item.visible ? "on" : ""}`}
                  onClick={() => updateItem(idx, { visible: !item.visible })}
                >
                  <span className="switch__thumb" />
                  <span className="switch__label">{item.visible ? <Eye size={13} /> : <EyeOff size={13} />}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={15} className="spin" /> Guardando...
            </>
          ) : (
            "Guardar categorías"
          )}
        </button>
      </div>
    </form>
  );
}
