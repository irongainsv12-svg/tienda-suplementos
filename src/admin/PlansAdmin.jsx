import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { formatPrice } from "../lib/format";
import { cleanText, cleanMultiline, toNumber, toInt } from "../lib/sanitize";

const empty = () => ({ id: null, name: "", price: "", period: "por mes", description: "", featuresText: "", is_featured: false, is_active: true, sort_order: "0" });

function toForm(p) {
  return {
    id: p.id,
    name: p.name || "",
    price: String(p.price ?? ""),
    period: p.period || "",
    description: p.description || "",
    featuresText: (p.features || []).join("\n"),
    is_featured: !!p.is_featured,
    is_active: p.is_active !== false,
    sort_order: String(p.sort_order ?? 0),
  };
}

function PlanForm({ initial, onCancel, onSaved }) {
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = [];
    const name = cleanText(f.name, 80);
    const period = cleanText(f.period, 40);
    const price = toNumber(f.price, { min: 0, max: 100000 });
    const sort = toInt(f.sort_order, { min: 0, max: 9999 });
    if (!name) errs.push("El nombre es obligatorio.");
    if (price === null || String(f.price).trim() === "") errs.push("Precio inválido.");
    if (!period) errs.push("Indica el período (por mes, por día...).");
    if (sort === null) errs.push("Orden inválido.");
    const features = f.featuresText.split("\n").map((l) => cleanText(l, 120)).filter(Boolean).slice(0, 12);
    if (errs.length) {
      setErrors(errs);
      toast.error(errs[0]);
      return;
    }
    setBusy(true);
    const payload = { name, price, period, description: cleanMultiline(f.description, 400), features, is_featured: f.is_featured, is_active: f.is_active, sort_order: sort };
    const { error } = f.id ? await supabase.from("gym_plans").update(payload).eq("id", f.id) : await supabase.from("gym_plans").insert(payload);
    setBusy(false);
    if (error) {
      toast.error(`Error al guardar: ${error.message}`);
      return setErrors([`Error al guardar: ${error.message}`]);
    }
    toast.success(f.id ? "Plan actualizado." : "Plan creado.");
    onSaved();
  };

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <div className="admin-head" style={{ margin: 0 }}>
        <h2>{f.id ? "Editar plan" : "Nuevo plan"}</h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>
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
          <label htmlFor="pl-name">Nombre</label>
          <input id="pl-name" className="input" maxLength={80} value={f.name} onChange={set("name")} />
        </div>
        <div className="field">
          <label htmlFor="pl-price">Precio USD</label>
          <input id="pl-price" className="input" inputMode="decimal" value={f.price} onChange={set("price")} />
        </div>
        <div className="field">
          <label htmlFor="pl-period">Período</label>
          <input id="pl-period" className="input" maxLength={40} value={f.period} onChange={set("period")} placeholder="por mes" />
        </div>
        <div className="field">
          <label htmlFor="pl-sort">Orden</label>
          <input id="pl-sort" className="input" inputMode="numeric" value={f.sort_order} onChange={set("sort_order")} />
        </div>
        <div className="field full">
          <label htmlFor="pl-desc">Descripción corta</label>
          <input id="pl-desc" className="input" maxLength={400} value={f.description} onChange={set("description")} />
        </div>
        <div className="field full">
          <label htmlFor="pl-feat">Incluye (una línea por beneficio)</label>
          <textarea id="pl-feat" className="textarea" rows={4} value={f.featuresText} onChange={set("featuresText")} />
        </div>
        <label className="check">
          <input type="checkbox" checked={f.is_featured} onChange={set("is_featured")} /> Plan destacado
        </label>
        <label className="check">
          <input type="checkbox" checked={f.is_active} onChange={set("is_active")} /> Visible en la tienda
        </label>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={15} className="spin" /> Guardando...
            </>
          ) : (
            "Guardar plan"
          )}
        </button>
      </div>
    </form>
  );
}

export default function PlansAdmin() {
  const { reload } = useStore();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from("gym_plans").select("*").order("sort_order");
    if (err) setError(err.message);
    else {
      setError("");
      setRows(data || []);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const refresh = async () => {
    await load();
    reload();
  };

  const toggle = async (r) => {
    const next = !r.is_active;
    const { error: err } = await supabase.from("gym_plans").update({ is_active: next }).eq("id", r.id);
    if (err) toast.error(err.message);
    else {
      toast.success(next ? `Plan "${r.name}" visible.` : `Plan "${r.name}" oculto.`);
      refresh();
    }
  };
  const remove = async (r) => {
    if (!window.confirm(`¿Eliminar el plan "${r.name}"?`)) return;
    const { error: err } = await supabase.from("gym_plans").delete().eq("id", r.id);
    if (err) toast.error(err.message);
    else {
      toast.success(`Plan "${r.name}" eliminado.`);
      refresh();
    }
  };

  if (editing)
    return (
      <PlanForm
        initial={editing}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          refresh();
        }}
      />
    );

  return (
    <>
      <div className="admin-head">
        <h2>Planes del gimnasio</h2>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(empty())}>
          <Plus size={16} /> Nuevo plan
        </button>
      </div>
      {error && <div className="form-error" style={{ marginBottom: 12 }}>{error}</div>}
      {rows.length === 0 ? (
        <div className="empty">
          <h3>Sin planes</h3>
          <p>Crea el primer plan o pase del gimnasio.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Orden</th>
                <th>Plan</th>
                <th>Precio</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.sort_order}</td>
                  <td>
                    <strong>{r.name}</strong>
                    {r.is_featured ? <span className="muted"> · Destacado</span> : null}
                  </td>
                  <td>
                    {formatPrice(r.price)} <span className="muted">{r.period}</span>
                  </td>
                  <td>
                    <span className={`pill-state ${r.is_active ? "pill-state--on" : "pill-state--off"}`}>{r.is_active ? "Visible" : "Oculto"}</span>
                  </td>
                  <td>
                    <div className="actions">
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(toForm(r))}>
                        Editar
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
