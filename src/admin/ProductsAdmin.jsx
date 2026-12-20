import { useCallback, useEffect, useMemo, useState } from "react";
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

function ImageManager({ images, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");

  const upload = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    if (!files.length) return;
    setError("");
    if (images.length + files.length > 10) return setError("Máximo 10 imágenes por producto.");
    setBusy(true);
    const added = [];
    for (const file of files) {
      const ext = ALLOWED_IMAGE_TYPES[file.type];
      if (!ext) {
        setError("Solo se permiten imágenes JPG, PNG, WEBP o AVIF.");
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError(`"${cleanText(file.name, 40)}" supera los 5 MB.`);
        continue;
      }
      const path = `products/${crypto.randomUUID()}.${ext}`;
      const { error: err } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
      });
      if (err) {
        setError(`No se pudo subir la imagen: ${err.message}`);
        continue;
      }
      added.push(supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl);
    }
    setBusy(false);
    if (added.length) onChange([...images, ...added]);
  };

  const addUrl = () => {
    const u = safeUrl(url);
    if (!u) return setError("URL de imagen inválida.");
    setError("");
    onChange([...images, u]);
    setUrl("");
  };

  const move = (i, d) => {
    const next = [...images];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {error && <div className="form-error">{error}</div>}
      <div className="img-list">
        {images.map((src, i) => (
          <div key={src + i} className="img-item" title={i === 0 ? "Imagen principal" : ""}>
            <img src={src} alt="" />
            <button type="button" aria-label="Quitar imagen" onClick={() => onChange(images.filter((_, k) => k !== i))}>
              ×
            </button>
            <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, display: "flex", justifyContent: "space-between", background: "rgba(10,10,10,.8)", fontSize: 11 }}>
              <button type="button" style={{ position: "static", width: 24, border: 0 }} aria-label="Mover a la izquierda" onClick={() => move(i, -1)}>
                ‹
              </button>
              {i === 0 && <span style={{ alignSelf: "center", color: "var(--gold)" }}>Principal</span>}
              <button type="button" style={{ position: "static", width: 24, border: 0 }} aria-label="Mover a la derecha" onClick={() => move(i, 1)}>
                ›
              </button>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
          {busy ? "Subiendo..." : "Subir imágenes"}
          <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={upload} disabled={busy} />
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

function ProductForm({ initial, categories, onCancel, onSaved }) {
  const [f, setF] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const { errors: errs, payload } = validateProductForm(f);
    if (errs.length) return setErrors(errs);
    setErrors([]);
    setBusy(true);
    const q = f.id ? supabase.from("products").update(payload).eq("id", f.id) : supabase.from("products").insert(payload);
    const { error } = await q;
    setBusy(false);
    if (error) {
      setErrors([error.code === "23505" ? "Ya existe un producto con ese slug. Cambia el slug." : `Error al guardar: ${error.message}`]);
      return;
    }
    onSaved();
  };

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="admin-head" style={{ margin: 0 }}>
        <h2>{f.id ? "Editar producto" : "Nuevo producto"}</h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>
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
              setF((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(`${s.brand} ${name}`) }));
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="pf-brand">Marca</label>
          <input
            id="pf-brand"
            className="input"
            maxLength={60}
            value={f.brand}
            onChange={(e) => {
              const brand = e.target.value;
              setF((s) => ({ ...s, brand, slug: slugTouched ? s.slug : slugify(`${brand} ${s.name}`) }));
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="pf-type">Tipo</label>
          <select id="pf-type" className="input" value={f.type} onChange={set("type")}>
            {Object.entries(PRODUCT_TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pf-cat">Categoría</label>
          <input id="pf-cat" className="input" list="pf-cats" maxLength={60} value={f.category} onChange={set("category")} />
          <datalist id="pf-cats">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="field full">
          <label htmlFor="pf-slug">Slug (URL)</label>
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
          <small>/producto/{slugify(f.slug) || "..."}</small>
        </div>
        <div className="field">
          <label htmlFor="pf-price">Precio USD</label>
          <input id="pf-price" className="input" inputMode="decimal" value={f.price} onChange={set("price")} />
        </div>
        <div className="field">
          <label htmlFor="pf-compare">Precio anterior (oferta, opcional)</label>
          <input id="pf-compare" className="input" inputMode="decimal" value={f.compare_at_price} onChange={set("compare_at_price")} />
        </div>
        <div className="field">
          <label htmlFor="pf-stock">Stock general</label>
          <input id="pf-stock" className="input" inputMode="numeric" value={f.stock} onChange={set("stock")} />
          <small>Se usa cuando el producto no tiene variantes o una variante no define su propio stock.</small>
        </div>
        <div style={{ display: "grid", gap: 12, alignContent: "end" }}>
          <label className="check">
            <input type="checkbox" checked={f.is_featured} onChange={set("is_featured")} /> Destacado (aparece en Más vendidos)
          </label>
          <label className="check">
            <input type="checkbox" checked={f.is_active} onChange={set("is_active")} /> Visible en la tienda
          </label>
        </div>
        <div className="field full">
          <label htmlFor="pf-desc">Descripción y beneficios</label>
          <textarea id="pf-desc" className="textarea" rows={6} maxLength={4000} value={f.description} onChange={set("description")} />
          <small>Las líneas que empiezan con "- " se muestran como lista de beneficios.</small>
        </div>
        <div className="field">
          <label htmlFor="pf-variants">Variantes (una por línea)</label>
          <textarea
            id="pf-variants"
            className="textarea"
            rows={6}
            value={f.variantsText}
            onChange={set("variantsText")}
            placeholder={"Blue Raspberry | 39.99 | 8\nFruit Punch | 39.99 | 0"}
          />
          <small>Formato: Nombre | precio | stock. Precio y stock son opcionales.</small>
        </div>
        <div className="field">
          <label htmlFor="pf-specs">Especificaciones (una por línea)</label>
          <textarea
            id="pf-specs"
            className="textarea"
            rows={6}
            value={f.specsText}
            onChange={set("specsText")}
            placeholder={"Estaciones: 4\nGrupos musculares: Pecho, espalda, piernas\nDimensiones: 220 x 180 x 210 cm"}
          />
          <small>Formato: Clave: Valor.</small>
        </div>
        <div className="field full">
          <label>Imágenes</label>
          <ImageManager images={f.images} onChange={(images) => setF((s) => ({ ...s, images }))} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Guardando..." : "Guardar producto"}
        </button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function ProductsAdmin() {
  const { reload } = useStore();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    if (err) setError(err.message);
    else {
      setError("");
      setRows(data || []);
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    await load();
    reload();
  };

  const categories = useMemo(() => [...new Set(rows.map((r) => r.category))].sort(), [rows]);
  const list = rows.filter((r) => {
    const t = `${r.name} ${r.brand} ${r.category}`.toLowerCase();
    return (!q || t.includes(q.toLowerCase())) && (!typeFilter || r.type === typeFilter);
  });

  const toggle = async (r) => {
    const { error: err } = await supabase.from("products").update({ is_active: !r.is_active }).eq("id", r.id);
    if (err) setError(err.message);
    else refresh();
  };

  const duplicate = async (r) => {
    // eslint-disable-next-line no-unused-vars
    const { id, created_at, ...rest } = r;
    const copy = { ...rest, name: cleanText(`${r.name} (copia)`, 120), slug: `${r.slug}-copia-${Date.now().toString(36)}`.slice(0, 80), is_active: false, is_featured: false };
    const { error: err } = await supabase.from("products").insert(copy);
    if (err) setError(err.message);
    else refresh();
  };

  const remove = async (r) => {
    if (!window.confirm(`¿Eliminar "${r.name}" de forma permanente? Si solo quieres quitarlo de la tienda, usa Ocultar.`)) return;
    const { error: err } = await supabase.from("products").delete().eq("id", r.id);
    if (err) setError(err.message);
    else refresh();
  };

  if (editing) {
    return (
      <ProductForm
        initial={editing}
        categories={categories}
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
        <h2>Suplementos y máquinas</h2>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(emptyProductForm())}>
          Nuevo producto
        </button>
      </div>
      {error && <div className="form-error" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="admin-filters">
        <input className="input" placeholder="Buscar por nombre, marca o categoría" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <select className="select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Filtrar por tipo">
          <option value="">Todos los tipos</option>
          {Object.entries(PRODUCT_TYPES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <p className="muted">Cargando...</p>
      ) : list.length === 0 ? (
        <div className="empty">
          <h3>Sin productos</h3>
          <p>Crea el primero con el botón "Nuevo producto".</p>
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
                <th>Stock</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td>{r.images?.[0] ? <img src={r.images[0]} alt="" /> : null}</td>
                  <td>
                    <strong>{r.name}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {r.brand} · {PRODUCT_TYPES[r.type]}
                      {r.is_featured ? " · Destacado" : ""}
                    </div>
                  </td>
                  <td>{r.category}</td>
                  <td>{formatPrice(r.price)}</td>
                  <td>{r.stock}</td>
                  <td>
                    <span className={`pill-state ${r.is_active ? "pill-state--on" : "pill-state--off"}`}>{r.is_active ? "Visible" : "Oculto"}</span>
                  </td>
                  <td>
                    <div className="actions">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(productToForm(r))}>
                        Editar
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => duplicate(r)}>
                        Duplicar
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => toggle(r)}>
                        {r.is_active ? "Ocultar" : "Mostrar"}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(r)}>
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
