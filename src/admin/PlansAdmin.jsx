import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { formatPrice } from "../lib/format";
import { cleanText, cleanMultiline, toNumber, toInt } from "../lib/sanitize";
import Combobox from "./Combobox";

const DEFAULT_GROUPS = ["General", "Estudiantes", "Grupal"];

const empty = () => ({
  id: null,
  group_name: "General",
  name: "",
  price: "",
  period: "por mes",
  description: "",
  featuresText: "",
  enrollment_fee: "",
  is_featured: false,
  is_active: true,
  sort_order: "0",
});

function toForm(p) {
  return {
    id: p.id,
    group_name: p.group_name || "General",
    name: p.name || "",
    price: String(p.price ?? ""),
    period: p.period || "",
    description: p.description || "",
    featuresText: (p.features || []).join("\n"),
    enrollment_fee: p.enrollment_fee === null || p.enrollment_fee === undefined ? "" : String(p.enrollment_fee),
    is_featured: !!p.is_featured,
    is_active: p.is_active !== false,
    sort_order: String(p.sort_order ?? 0),
  };
}

function EnrollmentConfigCard() {
  const { settings, reload } = useStore();
  const initialFee = Number(settings.enrollment_fee) || 0;
  const [chargeFee, setChargeFee] = useState(initialFee > 0);
  const [feeValue, setFeeValue] = useState(initialFee > 0 ? String(initialFee) : "5.00");
  const [note, setNote] = useState(settings.enrollment_fee_note ?? "Pago único para nuevos socios");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const f = Number(settings.enrollment_fee) || 0;
    setChargeFee(f > 0);
    if (f > 0) setFeeValue(String(f));
    setNote(settings.enrollment_fee_note ?? "Pago único para nuevos socios");
  }, [settings.enrollment_fee, settings.enrollment_fee_note]);

  const save = async (e) => {
    e.preventDefault();
    let finalFee = 0;
    if (chargeFee) {
      const parsed = toNumber(feeValue, { min: 0.01, max: 10000 });
      if (parsed === null || parsed <= 0) {
        toast.error("Ingresa un costo de inscripción válido mayor a $0.");
        return;
      }
      finalFee = parsed;
    }

    setBusy(true);
    const { error } = await supabase.from("site_settings").upsert({
      id: 1,
      enrollment_fee: finalFee,
      enrollment_fee_note: cleanText(note, 160),
    });
    setBusy(false);

    if (error) {
      if (error.message?.includes("enrollment_fee")) {
        toast.error("Ejecuta primero supabase/gym_plans_and_enrollment.sql en Supabase.");
      } else {
        toast.error(`Error al guardar: ${error.message}`);
      }
      return;
    }
    toast.success(finalFee === 0 ? "Inscripción configurada como GRATIS ($0)." : `Inscripción actualizada a ${formatPrice(finalFee)}.`);
    reload();
  };

  return (
    <form className="panel" onSubmit={save} style={{ marginBottom: 24 }} noValidate>
      <div className="admin-head" style={{ margin: 0 }}>
        <div>
          <h2 style={{ fontSize: 20 }}>Costo de inscripción general</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Aplica a todos los planes que no tengan una inscripción específica.
          </p>
        </div>
        <div className="enroll-toggle">
          <button
            type="button"
            className={`btn btn-sm ${!chargeFee ? "btn-primary" : "btn-outline"}`}
            onClick={() => setChargeFee(false)}
          >
            Inscripción gratis ($0)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${chargeFee ? "btn-primary" : "btn-outline"}`}
            onClick={() => setChargeFee(true)}
          >
            Cobrar inscripción
          </button>
        </div>
      </div>

      <div className="form-grid">
        {chargeFee && (
          <div className="field">
            <label htmlFor="enr-fee">Monto de inscripción (USD)</label>
            <input
              id="enr-fee"
              className="input"
              inputMode="decimal"
              value={feeValue}
              onChange={(e) => setFeeValue(e.target.value)}
              placeholder="5.00"
            />
          </div>
        )}
        <div className={`field ${!chargeFee ? "full" : ""}`}>
          <label htmlFor="enr-note">Nota opcional</label>
          <input
            id="enr-note"
            className="input"
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ej. Incluye carnet o Solo aplica a nuevos ingresos"
          />
        </div>
      </div>

      <div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={14} className="spin" /> Guardando...
            </>
          ) : (
            "Guardar costo de inscripción"
          )}
        </button>
      </div>
    </form>
  );
}

function PlanForm({ initial, groups, onCancel, onSaved }) {
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = [];
    const group_name = cleanText(f.group_name, 60) || "General";
    const name = cleanText(f.name, 80);
    const period = cleanText(f.period, 40);
    const price = toNumber(f.price, { min: 0, max: 100000 });
    const sort = toInt(f.sort_order, { min: 0, max: 9999 });

    let enrollment_fee = null;
    if (String(f.enrollment_fee).trim() !== "") {
      const parsedFee = toNumber(f.enrollment_fee, { min: 0, max: 10000 });
      if (parsedFee === null) errs.push("Inscripción específica inválida.");
      else enrollment_fee = parsedFee;
    }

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
    const payload = {
      group_name,
      name,
      price,
      period,
      description: cleanMultiline(f.description, 400),
      features,
      enrollment_fee,
      is_featured: f.is_featured,
      is_active: f.is_active,
      sort_order: sort,
    };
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
        <Combobox
          id="pl-group"
          label="Grupo / Categoría"
          value={f.group_name}
          options={groups}
          placeholder="General, Estudiantes, Grupal..."
          maxLength={60}
          onChange={(group_name) => setF((s) => ({ ...s, group_name }))}
        />
        <div className="field">
          <label htmlFor="pl-name">Nombre del plan</label>
          <input id="pl-name" className="input" maxLength={80} value={f.name} onChange={set("name")} placeholder="Plan Mensual" />
        </div>
        <div className="field">
          <label htmlFor="pl-price">Precio USD</label>
          <input id="pl-price" className="input" inputMode="decimal" value={f.price} onChange={set("price")} />
        </div>
        <div className="field">
          <label htmlFor="pl-period">Período / subtítulo</label>
          <input id="pl-period" className="input" maxLength={40} value={f.period} onChange={set("period")} placeholder="por mes" />
        </div>
        <div className="field">
          <label htmlFor="pl-enr">Inscripción específica (USD)</label>
          <input
            id="pl-enr"
            className="input"
            inputMode="decimal"
            value={f.enrollment_fee}
            onChange={set("enrollment_fee")}
            placeholder="Vacío = usar la general"
          />
          <small>Déjalo vacío para heredar el costo general, o pon 0 si este plan es gratis.</small>
        </div>
        <div className="field">
          <label htmlFor="pl-sort">Orden</label>
          <input id="pl-sort" className="input" inputMode="numeric" value={f.sort_order} onChange={set("sort_order")} />
        </div>
        <div className="field full">
          <label htmlFor="pl-desc">Descripción corta / nota</label>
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
  const { settings, reload } = useStore();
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

  const groups = useMemo(() => {
    const set = new Set(DEFAULT_GROUPS);
    rows.forEach((r) => {
      if (r.group_name) set.add(r.group_name);
    });
    return [...set];
  }, [rows]);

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
        groups={groups}
        onCancel={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          refresh();
        }}
      />
    );

  const generalFee = Number(settings.enrollment_fee) || 0;

  return (
    <>
      <EnrollmentConfigCard />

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
                <th>Grupo</th>
                <th>Plan</th>
                <th>Precio</th>
                <th>Inscripción</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const specific = r.enrollment_fee !== null && r.enrollment_fee !== undefined;
                const feeVal = specific ? Number(r.enrollment_fee) : generalFee;
                return (
                  <tr key={r.id}>
                    <td>{r.sort_order}</td>
                    <td>
                      <span className="muted">{r.group_name || "General"}</span>
                    </td>
                    <td>
                      <strong>{r.name}</strong>
                      {r.is_featured ? <span className="muted"> · Destacado</span> : null}
                    </td>
                    <td>
                      {formatPrice(r.price)} <span className="muted">{r.period}</span>
                    </td>
                    <td>
                      {feeVal <= 0 ? (
                        <span style={{ color: "var(--ok)", fontWeight: 600 }}>Gratis</span>
                      ) : (
                        <span>{formatPrice(feeVal)}</span>
                      )}
                      <span className="muted" style={{ fontSize: 11, display: "block" }}>
                        {specific ? "Específica" : "General"}
                      </span>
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
