import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowUp, ArrowDown, Eye, EyeOff, Loader2, Navigation, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { cleanText, cleanMultiline, slugify, SLUG_RE } from "../lib/sanitize";

const emptySection = (nextOrder = 1) => ({
  id: null,
  name: "",
  slug: "",
  description: "",
  sort_order: String(nextOrder),
  is_active: true,
  show_in_nav: true,
});

function toForm(s) {
  return {
    id: s.id,
    name: s.name || "",
    slug: s.slug || "",
    description: s.description || "",
    sort_order: String(s.sort_order ?? 0),
    is_active: s.is_active !== false,
    show_in_nav: s.show_in_nav !== false,
  };
}

function SectionForm({ initial, onCancel, onSaved }) {
  const [f, setF] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = [];
    const name = cleanText(f.name, 60);
    const slug = slugify(f.slug || name).slice(0, 60);
    const description = cleanMultiline(f.description, 400);
    const sort_order = Number.parseInt(f.sort_order, 10);

    if (!name) errs.push("El nombre es obligatorio.");
    if (!slug || !SLUG_RE.test(slug)) errs.push("El slug solo puede tener letras minúsculas, números y guiones.");
    if (!Number.isFinite(sort_order) || sort_order < 0) errs.push("El orden debe ser un número entero >= 0.");

    if (errs.length) {
      setErrors(errs);
      toast.error(errs[0]);
      return;
    }

    setErrors([]);
    setBusy(true);
    const payload = {
      name,
      slug,
      description,
      sort_order,
      is_active: !!f.is_active,
      show_in_nav: !!f.show_in_nav,
    };

    const { error } = f.id
      ? await supabase.from("catalog_sections").update(payload).eq("id", f.id)
      : await supabase.from("catalog_sections").insert(payload);

    setBusy(false);
    if (error) {
      const msg =
        error.code === "23505"
          ? "Ya existe una sección con ese slug."
          : error.message?.includes("catalog_sections")
          ? "Ejecuta primero supabase/dynamic_sections.sql en el SQL Editor de Supabase."
          : `Error al guardar: ${error.message}`;
      setErrors([msg]);
      toast.error(msg);
      return;
    }

    toast.success(f.id ? "Sección actualizada." : "Sección creada.");
    onSaved();
  };

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="admin-head" style={{ margin: 0 }}>
        <h2>{f.id ? "Editar sección" : "Nueva sección del catálogo"}</h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
      </div>
      {errors.length > 0 && (
        <div className="form-error" role="alert">
          {errors.join(" ")}
        </div>
      )}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="sec-name">Nombre visible</label>
          <input
            id="sec-name"
            className="input"
            maxLength={60}
            placeholder="Ej. Suplementos, Maquinaria, Ropa, Accesorios"
            value={f.name}
            onChange={(e) => {
              const name = e.target.value;
              setF((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(name).slice(0, 60) }));
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="sec-slug">Slug (URL)</label>
          <input
            id="sec-slug"
            className="input"
            maxLength={60}
            placeholder="suplementos"
            value={f.slug}
            onChange={(e) => {
              setSlugTouched(true);
              setF((s) => ({ ...s, slug: e.target.value }));
            }}
          />
          <small>/catalogo/{slugify(f.slug) || "..."}</small>
        </div>
        <div className="field full">
          <label htmlFor="sec-desc">Descripción (opcional)</label>
          <textarea
            id="sec-desc"
            className="textarea"
            rows={3}
            maxLength={400}
            placeholder="Texto corto que aparece en el encabezado de esta sección."
            value={f.description}
            onChange={set("description")}
          />
        </div>
        <div className="field">
          <label htmlFor="sec-order">Orden en el menú</label>
          <input id="sec-order" className="input" inputMode="numeric" value={f.sort_order} onChange={set("sort_order")} />
        </div>
        <div style={{ display: "grid", gap: 12, alignContent: "end" }}>
          <label className="check">
            <input type="checkbox" checked={f.show_in_nav} onChange={set("show_in_nav")} /> Mostrar en el menú superior (Navbar)
          </label>
          <label className="check">
            <input type="checkbox" checked={f.is_active} onChange={set("is_active")} /> Sección activa
          </label>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={15} className="spin" /> Guardando...
            </>
          ) : (
            "Guardar sección"
          )}
        </button>
      </div>
    </form>
  );
}

export default function SectionsAdmin() {
  const { reload } = useStore();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("catalog_sections").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: true });
    if (error) {
      setMissingTable(true);
      setRows([]);
    } else {
      setMissingTable(false);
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

  const toggleField = async (r, field, labelOn, labelOff) => {
    setBusyId(r.id);
    const next = !r[field];
    const { error } = await supabase.from("catalog_sections").update({ [field]: next }).eq("id", r.id);
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success(`"${r.name}": ${next ? labelOn : labelOff}`);
    refresh();
  };

  const move = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    const a = rows[idx];
    const b = rows[target];
    setBusyId(a.id);
    const orderA = Number(a.sort_order) || idx;
    const orderB = Number(b.sort_order) || target;
    const newOrderA = orderA === orderB ? target : orderB;
    const newOrderB = orderA === orderB ? idx : orderA;

    const [r1, r2] = await Promise.all([
      supabase.from("catalog_sections").update({ sort_order: newOrderA }).eq("id", a.id),
      supabase.from("catalog_sections").update({ sort_order: newOrderB }).eq("id", b.id),
    ]);
    setBusyId(null);
    if (r1.error || r2.error) return toast.error("No se pudo reordenar.");
    toast.success("Orden actualizado.");
    refresh();
  };

  const remove = async (r) => {
    if (!window.confirm(`¿Eliminar la sección "${r.name}"? Los productos asignados no se borran.`)) return;
    setBusyId(r.id);
    const { error } = await supabase.from("catalog_sections").delete().eq("id", r.id);
    setBusyId(null);
    if (error) return toast.error(error.message);
    toast.success(`Sección "${r.name}" eliminada.`);
    refresh();
  };

  if (editing) {
    return (
      <SectionForm
        initial={editing}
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
          <h2>Secciones del catálogo</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Controla qué categorías principales aparecen en el menú superior (ej. Suplementos, Maquinaria, Ropa, Accesorios).
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(emptySection(rows.length + 1))} disabled={missingTable}>
          <Plus size={16} /> Nueva sección
        </button>
      </div>

      {missingTable && (
        <div className="form-error" style={{ marginBottom: 16 }}>
          La tabla <code>catalog_sections</code> aún no existe en Supabase. Ejecuta <code>supabase/dynamic_sections.sql</code> en el SQL Editor.
        </div>
      )}

      {loading ? (
        <div className="admin-skeletons">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="admin-skeleton-row" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="empty">
          <h3>Sin secciones creadas</h3>
          <p>
            El menú superior muestra actualmente solo <strong>Inicio</strong> y <strong>Nuestro Gimnasio</strong>. Crea tu primera sección para agregarla al catálogo y al Navbar.
          </p>
          <button type="button" className="btn btn-primary" style={{ marginTop: 18 }} onClick={() => setEditing(emptySection(1))} disabled={missingTable}>
            <Plus size={16} /> Crear primera sección
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Orden</th>
                <th>Sección</th>
                <th>Ruta</th>
                <th>En Navbar</th>
                <th>Activa</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const isBusy = busyId === r.id;
                return (
                  <tr key={r.id} style={{ opacity: isBusy ? 0.6 : 1 }}>
                    <td>
                      <div className="home-cat-row__order">
                        <button type="button" className="btn btn-outline btn-sm" aria-label={`Subir ${r.name}`} onClick={() => move(idx, -1)} disabled={idx === 0 || isBusy}>
                          <ArrowUp size={13} />
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" aria-label={`Bajar ${r.name}`} onClick={() => move(idx, 1)} disabled={idx === rows.length - 1 || isBusy}>
                          <ArrowDown size={13} />
                        </button>
                      </div>
                    </td>
                    <td>
                      <strong>{r.name}</strong>
                      {r.description && (
                        <div className="muted" style={{ fontSize: 12, maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {r.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <code>/catalogo/{r.slug}</code>
                    </td>
                    <td>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={r.show_in_nav}
                        aria-label={`Mostrar ${r.name} en Navbar`}
                        className={`switch ${r.show_in_nav ? "on" : ""}`}
                        onClick={() => toggleField(r, "show_in_nav", "visible en Navbar", "oculta del Navbar")}
                        disabled={isBusy}
                      >
                        <span className="switch__thumb" />
                        <span className="switch__label">
                          <Navigation size={12} />
                        </span>
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={r.is_active}
                        aria-label={`Activar ${r.name}`}
                        className={`switch ${r.is_active ? "on" : ""}`}
                        onClick={() => toggleField(r, "is_active", "activada", "desactivada")}
                        disabled={isBusy}
                      >
                        <span className="switch__thumb" />
                        <span className="switch__label">{r.is_active ? <Eye size={13} /> : <EyeOff size={13} />}</span>
                      </button>
                    </td>
                    <td>
                      <div className="actions">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(toForm(r))} disabled={isBusy}>
                          <Pencil size={13} /> Editar
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(r)} disabled={isBusy}>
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
