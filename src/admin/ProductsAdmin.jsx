import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Minus, Eye, EyeOff, Pencil, Copy, Trash2, RefreshCw, Upload } from "lucide-react";
import { supabase, STORAGE_BUCKET } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { formatPrice } from "../lib/format";
import { cleanText, safeUrl, slugify } from "../lib/sanitize";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  PRODUCT_TYPES,
  emptyProductForm,
  productToForm,
  validateProductForm,
} from "../lib/adminForms";
import Combobox from "./Combobox";

function ImageManager({ images, onChange }) {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState([]);
  const [url, setUrl] = useState("");

  useEffect(() => {
    return () => {
      pending.forEach((p) => URL.revokeObjectURL(p.preview));
    };
  }, [pending]);

  const onSelectFiles = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    if (!files.length) return;
    if (images.length + pending.length + files.length > 10) {
      toast.error("Máximo 10 imágenes por producto.");
      return;
    }

    const valid = [];
    for (const file of files) {
      const ext = ALLOWED_IMAGE_TYPES[file.type];
      if (!ext) {
        toast.error(`Formato no permitido en "${cleanText(file.name, 40)}". Usa JPG, PNG, WEBP o AVIF.`);
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast.error(`"${cleanText(file.name, 40)}" supera los 5 MB.`);
        continue;
      }
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        ext,
        preview: URL.createObjectURL(file),
        name: cleanText(file.name, 40),
      });
    }
    if (valid.length) setPending((prev) => [...prev, ...valid]);
  };

  const removePending = (id) => {
    setPending((prev) => {
      const item = prev.find((p) => p.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return prev.filter((p) => p.id !== id);
    });
  };

  const confirmUpload = async () => {
    if (!pending.length) return;
    setBusy(true);
    const added = [];
    for (const item of pending) {
      const path = `products/${crypto.randomUUID()}.${item.ext}`;
      const { error: err } = await supabase.storage.from(STORAGE_BUCKET).upload(path, item.file, {
        cacheControl: "31536000",
        contentType: item.file.type,
        upsert: false,
      });
      if (err) {
        toast.error(`No se pudo subir "${item.name}": ${err.message}`);
        continue;
      }
      added.push(supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl);
      URL.revokeObjectURL(item.preview);
    }
    setBusy(false);
    setPending([]);
    if (added.length) {
      onChange([...images, ...added]);
      toast.success(added.length === 1 ? "Imagen subida correctamente." : `${added.length} imágenes subidas.`);
    }
  };

  const addUrl = () => {
    const u = safeUrl(url);
    if (!u) {
      toast.error("URL de imagen inválida.");
      return;
    }
    if (images.length >= 10) {
      toast.error("Máximo 10 imágenes por producto.");
      return;
    }
    onChange([...images, u]);
    setUrl("");
    toast.success("URL agregada.");
  };

  const move = (i, d) => {
    const next = [...images];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      {images.length > 0 && (
        <div className="img-list">
          {images.map((src, i) => (
            <div key={src + i} className="img-item" title={i === 0 ? "Imagen principal" : ""}>
              <img src={src} alt="" />
              <button type="button" aria-label="Quitar imagen" onClick={() => onChange(images.filter((_, k) => k !== i))}>
                ×
              </button>
              <div className="img-item__bar">
                <button type="button" aria-label="Mover a la izquierda" onClick={() => move(i, -1)}>
                  ‹
                </button>
                {i === 0 && <span className="img-item__tag">Principal</span>}
                <button type="button" aria-label="Mover a la derecha" onClick={() => move(i, 1)}>
                  ›
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {pending.length > 0 && (
        <div className="pending-box">
          <div className="pending-box__head">
            <span>Vista previa ({pending.length} por confirmar)</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={confirmUpload} disabled={busy}>
              {busy ? (
                <>
                  <Loader2 size={14} className="spin" /> Subiendo...
                </>
              ) : (
                <>
                  <Upload size={14} /> Confirmar subida
                </>
              )}
            </button>
          </div>
          <div className="img-list">
            {pending.map((p) => (
              <div key={p.id} className="img-item img-item--pending">
                <img src={p.preview} alt={p.name} />
                <button type="button" aria-label="Descartar vista previa" onClick={() => removePending(p.id)} disabled={busy}>
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <label className="btn btn-outline btn-sm" style={{ cursor: busy ? "not-allowed" : "pointer" }}>
          <Upload size={14} /> Seleccionar imágenes
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={onSelectFiles} disabled={busy} />
        </label>
        <input className="input" style={{ maxWidth: 340 }} placeholder="o pega una URL https://..." value={url} onChange={(e) => setUrl(e.target.value)} aria-label="URL de imagen" />
        <button type="button" className="btn btn-outline btn-sm" onClick={addUrl} disabled={!url.trim()}>
          Agregar URL
        </button>
      </div>
      <small className="muted">JPG, PNG, WEBP o AVIF hasta 5 MB. La primera imagen es la principal.</small>
    </div>
  );
}

function SpecsEditor({ rows, onChange }) {
  const addRow = () => onChange([...rows, { key: "", value: "" }]);
  const updateRow = (idx, patch) => onChange(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const removeRow = (idx) => onChange(rows.filter((_, i) => i !== idx));

  return (
    <div className="field full">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <label style={{ margin: 0 }}>Especificaciones / atributos (clave - valor)</label>
        <button type="button" className="btn btn-outline btn-sm" onClick={addRow}>
          <Plus size={14} /> Agregar atributo
        </button>
      </div>
      {rows.length === 0 ? (
        <small className="muted">Opcional: agrega datos según la sección (ej. Talla: M, L · Material: Cuero · Porciones: 30).</small>
      ) : (
        <div className="specs-kv-list">
          {rows.map((r, idx) => (
            <div key={idx} className="specs-kv-row">
              <input
                className="input"
                maxLength={60}
                placeholder="Clave (ej. Talla, Material)"
                value={r.key}
                onChange={(e) => updateRow(idx, { key: e.target.value })}
              />
              <input
                className="input"
                maxLength={200}
                placeholder="Valor (ej. M, L / Cuero)"
                value={r.value}
                onChange={(e) => updateRow(idx, { value: e.target.value })}
              />
              <button type="button" className="btn btn-danger btn-sm" aria-label="Quitar atributo" onClick={() => removeRow(idx)}>
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductForm({ initial, brands, categories, sections, onCancel, onSaved }) {
  const [f, setF] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const autoSlug = (brandVal, nameVal) => slugify(`${brandVal} ${nameVal}`.trim());

  const submit = async (e) => {
    e.preventDefault();
    const { errors: errs, payload } = validateProductForm(f);
    if (errs.length) {
      setErrors(errs);
      toast.error(errs[0]);
      return;
    }
    setErrors([]);
    setBusy(true);
    const q = f.id ? supabase.from("products").update(payload).eq("id", f.id) : supabase.from("products").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) {
      const msg = error.code === "23505" ? "Ya existe un producto con ese slug. Cambia el slug." : `Error al guardar: ${error.message}`;
      setErrors([msg]);
      toast.error(msg);
      return;
    }
    toast.success(f.id ? "Producto actualizado." : "Producto creado.");
    onSaved();
  };

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="admin-head" style={{ margin: 0 }}>
        <h2>{f.id ? "Editar producto" : "Nuevo producto"}</h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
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
          <label htmlFor="pf-name">Nombre</label>
          <input
            id="pf-name"
            className="input"
            maxLength={120}
            value={f.name}
            onChange={(e) => {
              const name = e.target.value;
              setF((s) => ({ ...s, name, slug: slugTouched ? s.slug : autoSlug(s.brand, name) }));
            }}
          />
        </div>

        <Combobox
          id="pf-brand"
          label="Marca"
          value={f.brand}
          options={brands}
          placeholder="Buscar o crear marca..."
          maxLength={60}
          onChange={(brand) => setF((s) => ({ ...s, brand, slug: slugTouched ? s.slug : autoSlug(brand, s.name) }))}
        />

        <div className="field">
          <label htmlFor="pf-section">Sección del catálogo</label>
          <select
            id="pf-section"
            className="input"
            value={f.section_slug}
            onChange={(e) => {
              const sec = e.target.value;
              setF((s) => ({
                ...s,
                section_slug: sec,
                type: sec === "maquinaria" ? "machine" : "supplement",
              }));
            }}
          >
            <option value="">Por defecto ({PRODUCT_TYPES[f.type] || "Suplemento"})</option>
            {sections.map((s) => (
              <option key={s.id || s.slug} value={s.slug}>
                {s.name} (/catalogo/{s.slug})
              </option>
            ))}
          </select>
        </div>

        <Combobox
          id="pf-cat"
          label="Categoría"
          value={f.category}
          options={categories}
          placeholder="Buscar o crear categoría..."
          maxLength={60}
          onChange={(category) => setF((s) => ({ ...s, category }))}
        />

        <div className="field full">
          <label htmlFor="pf-slug">Slug (URL)</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="pf-slug"
              className="input"
              maxLength={80}
              value={f.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setF((s) => ({ ...s, slug: e.target.value }));
              }}
            />
            <button
              type="button"
              className="btn btn-outline btn-sm"
              title="Regenerar slug desde marca y nombre"
              onClick={() => {
                setSlugTouched(false);
                setF((s) => ({ ...s, slug: autoSlug(s.brand, s.name) }));
              }}
            >
              <RefreshCw size={14} /> Regenerar
            </button>
          </div>
          <small>/producto/{slugify(f.slug) || "..."}</small>
        </div>

        <div className="field">
          <label htmlFor="pf-price">Precio Santa Ana (USD)</label>
          <input id="pf-price" className="input" inputMode="decimal" value={f.price} onChange={set("price")} />
        </div>
        <div className="field">
          <label htmlFor="pf-price-outside">Precio Departamental (USD, opcional — si está vacío usa el de Santa Ana)</label>
          <input
            id="pf-price-outside"
            className="input"
            inputMode="decimal"
            value={f.price_outside}
            onChange={set("price_outside")}
            placeholder="Vacío = usar precio Santa Ana"
          />
        </div>
        <div className="field">
          <label htmlFor="pf-compare">Precio anterior (oferta, opcional)</label>
          <input id="pf-compare" className="input" inputMode="decimal" value={f.compare_at_price} onChange={set("compare_at_price")} />
        </div>
        <div className="field">
          <label htmlFor="pf-ship">Envío fuera de Santa Ana (USD, opcional)</label>
          <input
            id="pf-ship"
            className="input"
            inputMode="decimal"
            value={f.shipping_fee_outside}
            onChange={set("shipping_fee_outside")}
            placeholder="0.00 (Vacío = Gratis / usar tarifa general)"
          />
          <small>Útil para maquinaria pesada; si lo dejas vacío aplica la tarifa general ($0.00 gratis por defecto).</small>
        </div>
        <div className="field">
          <label htmlFor="pf-stock">Stock general</label>
          <input id="pf-stock" className="input" inputMode="numeric" value={f.stock} onChange={set("stock")} />
          <small>Se usa cuando el producto no tiene variantes o una variante no define su propio stock.</small>
        </div>
        <div className="field full" style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <label className="check">
            <input type="checkbox" checked={f.is_featured} onChange={set("is_featured")} /> Destacado (aparece en Más vendidos)
          </label>
          <label className="check">
            <input type="checkbox" checked={f.is_active} onChange={set("is_active")} /> Visible en la tienda
          </label>
        </div>
        <div className="field full">
          <label htmlFor="pf-desc">Descripción y beneficios</label>
          <textarea id="pf-desc" className="textarea" rows={5} maxLength={4000} value={f.description} onChange={set("description")} />
          <small>Las líneas que empiezan con &quot;- &quot; se muestran como lista de beneficios.</small>
        </div>
        <div className="field full">
          <label htmlFor="pf-variants">Variantes (una por línea)</label>
          <textarea
            id="pf-variants"
            className="textarea"
            rows={4}
            value={f.variantsText}
            onChange={set("variantsText")}
            placeholder={"Blue Raspberry | 39.99 | 8\nFruit Punch | 39.99 | 0"}
          />
          <small>Formato: Nombre | precio | stock. Precio y stock son opcionales.</small>
        </div>
        <SpecsEditor rows={f.specsRows} onChange={(specsRows) => setF((s) => ({ ...s, specsRows }))} />
        <div className="field full">
          <label>Imágenes</label>
          <ImageManager images={f.images} onChange={(images) => setF((s) => ({ ...s, images }))} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={16} className="spin" /> Guardando...
            </>
          ) : (
            "Guardar producto"
          )}
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function ProductsAdmin() {
  const { products: fallbackList, reload } = useStore();
  const [rows, setRows] = useState([]);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [prodRes, secRes] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("catalog_sections").select("id,slug,name,sort_order").order("sort_order", { ascending: true }),
    ]);
    if (prodRes.error) toast.error(`Error cargando productos: ${prodRes.error.message}`);
    else setRows(prodRes.data || []);
    if (!secRes.error && secRes.data) setSections(secRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    await load();
    reload();
  };

  // Combina valores existentes en Supabase y fallback de catálogo para evitar duplicados desde el día 1
  const sourceForOptions = rows.length ? rows : fallbackList;
  const categories = useMemo(
    () => [...new Set(sourceForOptions.map((r) => r.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [sourceForOptions]
  );
  const brands = useMemo(
    () => [...new Set(sourceForOptions.map((r) => r.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [sourceForOptions]
  );

  const list = rows.filter((r) => {
    const text = `${r.name} ${r.brand} ${r.category} ${r.slug}`.toLowerCase();
    const matchQ = !q || text.includes(q.toLowerCase());
    const matchCat = !catFilter || r.category === catFilter;
    const st = Number(r.stock) || 0;
    const matchStock =
      !stockFilter ||
      (stockFilter === "in" && st > 0) ||
      (stockFilter === "low" && st > 0 && st < 3) ||
      (stockFilter === "out" && st <= 0);
    return matchQ && matchCat && matchStock;
  });

  const toggleVisibility = async (r) => {
    setBusyId(r.id);
    const next = !r.is_active;
    const { error: err } = await supabase.from("products").update({ is_active: next }).eq("id", r.id);
    setBusyId(null);
    if (err) return toast.error(err.message);
    toast.success(next ? `"${r.name}" ahora es visible.` : `"${r.name}" quedó oculto.`);
    refresh();
  };

  const adjustStock = async (r, delta) => {
    const current = Number(r.stock) || 0;
    const next = Math.max(0, current + delta);
    if (next === current) return;
    setBusyId(r.id);
    const { error: err } = await supabase.from("products").update({ stock: next }).eq("id", r.id);
    setBusyId(null);
    if (err) return toast.error(err.message);
    setRows((prev) => prev.map((x) => (x.id === r.id ? { ...x, stock: next } : x)));
    toast.success(`Stock de "${r.name}": ${next}`);
    reload();
  };

  const duplicate = async (r) => {
    setBusyId(r.id);
    // eslint-disable-next-line no-unused-vars
    const { id, created_at, ...rest } = r;
    const copy = {
      ...rest,
      name: cleanText(`${r.name} (copia)`, 120),
      slug: `${r.slug}-copia-${Date.now().toString(36)}`.slice(0, 80),
      is_active: false,
      is_featured: false,
    };
    const { error: err } = await supabase.from("products").insert(copy);
    setBusyId(null);
    if (err) return toast.error(err.message);
    toast.success(`"${r.name}" duplicado (oculto por defecto).`);
    refresh();
  };

  const remove = async (r) => {
    if (!window.confirm(`¿Eliminar "${r.name}" de forma permanente? Si solo quieres quitarlo de la tienda, usa el interruptor de visibilidad.`)) return;
    setBusyId(r.id);
    const { error: err } = await supabase.from("products").delete().eq("id", r.id);
    setBusyId(null);
    if (err) return toast.error(err.message);
    toast.success(`"${r.name}" eliminado.`);
    refresh();
  };

  if (editing) {
    return (
      <ProductForm
        initial={editing}
        brands={brands}
        categories={categories}
        sections={sections}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          refresh();
        }}
      />
    );
  }

  return (
    <>
      <div className="admin-head">
        <div>
          <h2>Productos</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            {rows.length} registrados · Ajusta stock o visibilidad directo en la tabla.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(emptyProductForm())}>
          <Plus size={16} /> Nuevo producto
        </button>
      </div>

      <div className="admin-filters">
        <input className="input" placeholder="Buscar por nombre, marca o slug..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar producto" />
        <select className="select" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label="Filtrar por categoría">
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select className="select" value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} aria-label="Filtrar por stock">
          <option value="">Todo el stock</option>
          <option value="in">En stock (&gt; 0)</option>
          <option value="low">Stock bajo (&lt; 3)</option>
          <option value="out">Agotados (0)</option>
        </select>
      </div>

      {loading ? (
        <div className="admin-skeletons">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="admin-skeleton-row" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="empty">
          <h3>Sin productos</h3>
          <p>{rows.length === 0 ? 'Crea el primero con "Nuevo producto".' : "Ningún producto coincide con los filtros."}</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th></th>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Precio</th>
                <th>Stock rápido</th>
                <th>Visible</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const isBusy = busyId === r.id;
                const st = Number(r.stock) || 0;
                return (
                  <tr key={r.id} style={{ opacity: isBusy ? 0.65 : 1 }}>
                    <td>{r.images?.[0] ? <img src={r.images[0]} alt="" /> : <div className="table__placeholder" />}</td>
                    <td>
                      <strong>{r.name}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {r.brand} · {PRODUCT_TYPES[r.type]}
                        {r.is_featured ? " · Destacado" : ""}
                      </div>
                    </td>
                    <td>{r.category}</td>
                    <td>{formatPrice(r.price)}</td>
                    <td>
                      <div className="quick-stock">
                        <button type="button" aria-label={`Restar stock a ${r.name}`} onClick={() => adjustStock(r, -1)} disabled={isBusy || st <= 0}>
                          <Minus size={13} />
                        </button>
                        <span className={st === 0 ? "stock-zero" : st < 3 ? "stock-low" : ""}>{st}</span>
                        <button type="button" aria-label={`Sumar stock a ${r.name}`} onClick={() => adjustStock(r, 1)} disabled={isBusy}>
                          <Plus size={13} />
                        </button>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={r.is_active}
                        aria-label={r.is_active ? `Ocultar ${r.name}` : `Mostrar ${r.name}`}
                        className={`switch ${r.is_active ? "on" : ""}`}
                        onClick={() => toggleVisibility(r)}
                        disabled={isBusy}
                      >
                        <span className="switch__thumb" />
                        <span className="switch__label">{r.is_active ? <Eye size={13} /> : <EyeOff size={13} />}</span>
                      </button>
                    </td>
                    <td>
                      <div className="actions">
                        <button type="button" className="btn btn-outline btn-sm" title="Editar" onClick={() => setEditing(productToForm(r))} disabled={isBusy}>
                          <Pencil size={13} /> Editar
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" title="Duplicar" onClick={() => duplicate(r)} disabled={isBusy}>
                          <Copy size={13} />
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" title="Eliminar" onClick={() => remove(r)} disabled={isBusy}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
