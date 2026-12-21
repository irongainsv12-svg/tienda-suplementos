import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, Eye, EyeOff, Loader2, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { supabase, STORAGE_BUCKET } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { DEFAULT_HOME_CATEGORIES } from "../data/fallbackData";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "../lib/adminForms";
import { cleanText, safeUrl, slugify } from "../lib/sanitize";

function mergeCategories(saved) {
  if (!Array.isArray(saved)) {
    return DEFAULT_HOME_CATEGORIES.map((c) => ({ ...c }));
  }
  const byId = new Map(DEFAULT_HOME_CATEGORIES.map((c) => [c.id, c]));
  const seen = new Set();
  const list = [];

  saved.forEach((item) => {
    if (!item || typeof item !== "object") return;
    const base = byId.get(item.id) || {};
    const id = cleanText(item.id || slugify(item.category || item.label), 40);
    if (!id || seen.has(id)) return;
    seen.add(id);
    const cat = cleanText(item.category || base.category || id, 60);
    const sectionSlug = cleanText(item.section_slug ?? base.section_slug ?? "", 60);
    const fallbackTo = sectionSlug ? `/catalogo/${sectionSlug}` : base.to || `/suplementos?categoria=${encodeURIComponent(cat)}`;
    list.push({
      id,
      category: cat,
      label: cleanText(item.label || base.label || cat, 60),
      section_slug: sectionSlug,
      to: safeUrl(item.to || fallbackTo) || fallbackTo,
      default_img: safeUrl(item.default_img || base.default_img) || base.default_img || "/img/tub-white.jpg",
      product_id: cleanText(item.product_id || "", 80),
      custom_img: safeUrl(item.custom_img || ""),
      visible: item.visible !== false,
      cls: cleanText(item.cls ?? base.cls ?? "", 40),
    });
  });

  return list;
}

function resolveCoverMode(item) {
  if (item.product_id) return "product";
  if (item.custom_img) return "custom";
  return "default";
}

export default function HomeCategoriesAdmin() {
  const { settings, products: storeProducts, sections: storeSections, reload } = useStore();
  const [items, setItems] = useState(() => mergeCategories(settings.home_categories));
  const [products, setProducts] = useState(storeProducts);
  const [sections, setSections] = useState(storeSections);
  const [busy, setBusy] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);

  // Estado del formulario inline para "+ Agregar categoría"
  const [showAdd, setShowAdd] = useState(false);
  const [addMode, setAddMode] = useState("custom"); // "section" | "category" | "custom"
  const [addSectionSlug, setAddSectionSlug] = useState("");
  const [addExistingCat, setAddExistingCat] = useState("");
  const [addCustomName, setAddCustomName] = useState("");

  const loadData = useCallback(async () => {
    if (!supabase) return;
    const [prodRes, secRes] = await Promise.all([
      supabase.from("products").select("id,name,brand,type,category,section_slug,images,is_active").order("name", { ascending: true }),
      supabase.from("catalog_sections").select("id,slug,name,sort_order,is_active").order("sort_order", { ascending: true }),
    ]);
    if (!prodRes.error && prodRes.data) setProducts(prodRes.data);
    if (!secRes.error && secRes.data) setSections(secRes.data);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setItems(mergeCategories(settings.home_categories));
  }, [settings.home_categories]);

  const existingProductCategories = useMemo(
    () => [...new Set(products.map((p) => cleanText(p.category, 60)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [products]
  );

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

  const removeItem = (idx) => {
    const target = items[idx];
    setItems((prev) => prev.filter((_, i) => i !== idx));
    toast.info(`"${target.label}" quitada de la lista. Pulsa Guardar para aplicar.`);
  };

  const resetDefaults = () => {
    setItems(DEFAULT_HOME_CATEGORIES.map((c) => ({ ...c })));
    toast.info("Categorías restablecidas. Pulsa Guardar para aplicar.");
  };

  const handleAddCategory = () => {
    let label = "";
    let category = "";
    let section_slug = "";
    let to = "";

    if (addMode === "section") {
      const sec = sections.find((s) => s.slug === addSectionSlug);
      if (!sec) return toast.error("Selecciona una sección del catálogo.");
      label = cleanText(sec.name, 60);
      category = label;
      section_slug = sec.slug;
      to = `/catalogo/${sec.slug}`;
    } else if (addMode === "category") {
      const cat = cleanText(addExistingCat, 60);
      if (!cat) return toast.error("Selecciona una categoría existente.");
      const sample = products.find((p) => p.category === cat);
      label = cat;
      category = cat;
      section_slug = sample?.section_slug || "";
      to = section_slug ? `/catalogo/${section_slug}?categoria=${encodeURIComponent(cat)}` : sample?.type === "machine" ? "/maquinaria" : `/suplementos?categoria=${encodeURIComponent(cat)}`;
    } else {
      const name = cleanText(addCustomName, 60);
      if (!name) return toast.error("Escribe un nombre para la categoría.");
      label = name;
      category = name;
      section_slug = "";
      to = `/suplementos?categoria=${encodeURIComponent(name)}`;
    }

    const baseId = slugify(section_slug || label) || `cat-${Date.now().toString(36)}`;
    let id = baseId.slice(0, 40);
    let n = 2;
    while (items.some((x) => x.id === id)) {
      id = `${baseId.slice(0, 36)}-${n}`;
      n += 1;
    }

    setItems((prev) => [
      ...prev,
      {
        id,
        category,
        label,
        section_slug,
        to,
        default_img: "/img/tub-white.jpg",
        product_id: "",
        custom_img: "",
        visible: true,
        cls: "",
      },
    ]);
    setAddCustomName("");
    setAddSectionSlug("");
    setAddExistingCat("");
    setShowAdd(false);
    toast.success(`Tarjeta "${label}" agregada. Pulsa Guardar para publicar.`);
  };

  const handleUploadCustomImage = async (idx, itemId, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!supabase) return toast.error("Supabase no está configurado para subir imágenes.");

    const ext = ALLOWED_IMAGE_TYPES[file.type];
    if (!ext) return toast.error("Usa JPG, PNG, WEBP o AVIF.");
    if (file.size > MAX_IMAGE_BYTES) return toast.error("La imagen supera los 5 MB.");

    setUploadingId(itemId);
    const path = `categories/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
      cacheControl: "31536000",
      contentType: file.type,
      upsert: false,
    });
    setUploadingId(null);

    if (error) {
      toast.error(`Error subiendo imagen: ${error.message}`);
      return;
    }
    const publicUrl = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
    updateItem(idx, { product_id: "", custom_img: publicUrl });
    toast.success("Imagen subida correctamente.");
  };

  const save = async (e) => {
    e.preventDefault();
    const cleaned = items.map((it) => ({
      id: it.id,
      category: cleanText(it.category, 60) || it.id,
      label: cleanText(it.label, 60) || it.category || it.id,
      section_slug: cleanText(it.section_slug || "", 60),
      to: safeUrl(it.to) || "/suplementos",
      default_img: safeUrl(it.default_img) || "/img/tub-white.jpg",
      product_id: cleanText(it.product_id || "", 80),
      custom_img: safeUrl(it.custom_img || ""),
      visible: !!it.visible,
      cls: cleanText(it.cls || "", 40),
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
            Agrega, elimina, reordena o cambia la imagen de cada tarjeta de categorías en el inicio.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              if (sections.length) setAddMode("section");
              else if (existingProductCategories.length) setAddMode("category");
              else setAddMode("custom");
              setShowAdd((s) => !s);
            }}
            disabled={busy}
          >
            <Plus size={14} /> Agregar categoría
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={resetDefaults} disabled={busy}>
            <RotateCcw size={14} /> Restablecer por defecto
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="home-cat-add">
          <div className="home-cat-add__tabs">
            {sections.length > 0 && (
              <button type="button" className={`btn btn-sm ${addMode === "section" ? "btn-primary" : "btn-outline"}`} onClick={() => setAddMode("section")}>
                Desde sección
              </button>
            )}
            {existingProductCategories.length > 0 && (
              <button type="button" className={`btn btn-sm ${addMode === "category" ? "btn-primary" : "btn-outline"}`} onClick={() => setAddMode("category")}>
                Categoría existente
              </button>
            )}
            <button type="button" className={`btn btn-sm ${addMode === "custom" ? "btn-primary" : "btn-outline"}`} onClick={() => setAddMode("custom")}>
              Nombre nuevo
            </button>
          </div>

          <div className="home-cat-add__row">
            {addMode === "section" && (
              <select className="select" value={addSectionSlug} onChange={(e) => setAddSectionSlug(e.target.value)} aria-label="Elegir sección">
                <option value="">Selecciona una sección...</option>
                {sections.map((s) => (
                  <option key={s.id || s.slug} value={s.slug}>
                    {s.name} (/catalogo/{s.slug})
                  </option>
                ))}
              </select>
            )}
            {addMode === "category" && (
              <select className="select" value={addExistingCat} onChange={(e) => setAddExistingCat(e.target.value)} aria-label="Elegir categoría">
                <option value="">Selecciona una categoría...</option>
                {existingProductCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
            {addMode === "custom" && (
              <input
                className="input"
                maxLength={60}
                placeholder="Ej. Ropa deportiva, Accesorios, Barras..."
                value={addCustomName}
                onChange={(e) => setAddCustomName(e.target.value)}
              />
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={handleAddCategory}>
              Añadir tarjeta
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowAdd(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty">
          <h3>Sin tarjetas configuradas</h3>
          <p>La sección de categorías no se mostrará en la página principal hasta que agregues al menos una tarjeta o restablezcas las de por defecto.</p>
        </div>
      ) : (
        <div className="home-cat-list">
          {items.map((item, idx) => {
            const mode = resolveCoverMode(item);
            const pool = products.filter((p) => {
              if (item.section_slug && p.section_slug === item.section_slug) return true;
              if (item.category === "Maquinaria") return p.type === "machine" || p.section_slug === "maquinaria";
              return p.category === item.category;
            });
            const selectedProd = pool.find((p) => p.id === item.product_id) || products.find((p) => p.id === item.product_id);
            const previewImg =
              (mode === "product" && selectedProd?.images?.[0]) ||
              (mode === "custom" && safeUrl(item.custom_img)) ||
              item.default_img ||
              "/img/tub-white.jpg";
            const badgeText =
              mode === "product" && selectedProd?.images?.[0] ? "Producto" : mode === "custom" && item.custom_img ? "Propia" : "Por defecto";

            return (
              <div key={item.id} className={`home-cat-row ${!item.visible ? "is-hidden" : ""}`}>
                <div className="home-cat-row__thumb">
                  <img src={previewImg} alt={item.label} />
                  <span>{badgeText}</span>
                </div>

                <div className="home-cat-row__fields">
                  <div className="field">
                    <label htmlFor={`hc-lbl-${item.id}`}>Título visible</label>
                    <input
                      id={`hc-lbl-${item.id}`}
                      className="input"
                      maxLength={60}
                      value={item.label}
                      onChange={(e) => updateItem(idx, { label: e.target.value })}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor={`hc-to-${item.id}`}>Enlace destino</label>
                    <input
                      id={`hc-to-${item.id}`}
                      className="input"
                      maxLength={140}
                      value={item.to}
                      onChange={(e) => updateItem(idx, { to: e.target.value })}
                      placeholder="/suplementos?categoria=..."
                    />
                  </div>

                  <div className="field">
                    <label htmlFor={`hc-mode-${item.id}`}>Origen de portada</label>
                    <select
                      id={`hc-mode-${item.id}`}
                      className="select"
                      value={mode}
                      onChange={(e) => {
                        const nextMode = e.target.value;
                        if (nextMode === "default") updateItem(idx, { product_id: "", custom_img: "" });
                        else if (nextMode === "product") updateItem(idx, { product_id: pool[0]?.id || "", custom_img: "" });
                        else updateItem(idx, { product_id: "", custom_img: item.custom_img || "" });
                      }}
                    >
                      <option value="default">Por defecto</option>
                      <option value="product">Producto asignado</option>
                      <option value="custom">Imagen propia (subir o URL)</option>
                    </select>
                  </div>

                  {mode === "product" && (
                    <div className="field">
                      <label htmlFor={`hc-prod-${item.id}`}>Producto de portada</label>
                      <select
                        id={`hc-prod-${item.id}`}
                        className="select"
                        value={item.product_id}
                        onChange={(e) => updateItem(idx, { product_id: e.target.value })}
                      >
                        <option value="">Selecciona un producto...</option>
                        {pool.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.brand} — {p.name}
                            {!p.images?.length ? " (sin foto)" : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {mode === "custom" && (
                    <div className="field">
                      <label htmlFor={`hc-cimg-${item.id}`}>URL o subida de imagen</label>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input
                          id={`hc-cimg-${item.id}`}
                          className="input"
                          placeholder="https://... o /img/..."
                          value={item.custom_img}
                          onChange={(e) => updateItem(idx, { custom_img: e.target.value })}
                        />
                        <label className="btn btn-outline btn-sm" style={{ cursor: uploadingId === item.id ? "not-allowed" : "pointer", flexShrink: 0 }}>
                          {uploadingId === item.id ? <Loader2 size={14} className="spin" /> : <Upload size={14} />}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            hidden
                            disabled={uploadingId === item.id}
                            onChange={(e) => handleUploadCustomImage(idx, item.id, e)}
                          />
                        </label>
                      </div>
                    </div>
                  )}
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

                  <button type="button" className="btn btn-danger btn-sm" aria-label={`Eliminar ${item.label}`} onClick={() => removeItem(idx)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
