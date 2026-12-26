import { useState } from "react";
import { MapPin, X, Check } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "../context/StoreContext";
import { useCart } from "../context/CartContext";
import { useOverlay } from "./useOverlay";
import { DEPARTAMENTOS } from "../lib/locations";
import { formatPrice } from "../lib/format";

export default function LocationModal() {
  const { userDepartment, selectUserDepartment, locationModalOpen, closeLocationModal, settings } = useStore();
  const { updateMeta } = useCart();

  const [selected, setSelected] = useState(userDepartment || "");
  const [error, setError] = useState("");

  useOverlay(locationModalOpen, closeLocationModal);

  if (!locationModalOpen) return null;

  const outsideFee = Math.max(0, Number(settings.outside_santa_ana_fee) || 0);
  const currentValue = selected || userDepartment;

  const handleConfirmManual = (e) => {
    e.preventDefault();
    const dept = currentValue;
    if (!dept) {
      setError("Selecciona un departamento para continuar.");
      return;
    }
    selectUserDepartment(dept, "manual");
    updateMeta({ department: dept });
    toast.success(`Entrega configurada para ${dept}`);
    closeLocationModal();
  };

  return (
    <>
      <div className="overlay" onClick={closeLocationModal} />
      <div className="loc-modal" role="dialog" aria-modal="true" aria-labelledby="loc-modal-title">
        <div className="loc-modal__head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <MapPin size={18} style={{ color: "var(--gold)" }} aria-hidden="true" />
            <h2 id="loc-modal-title">¿En qué departamento entregamos?</h2>
          </div>
          <button type="button" className="icon-btn" onClick={closeLocationModal} aria-label="Cerrar selector de ubicación">
            <X size={20} />
          </button>
        </div>

        <div className="loc-modal__body">
          <p className="muted" style={{ fontSize: 14 }}>
            Elige tu departamento para ver los precios correspondientes y condiciones de entrega.
            {outsideFee > 0 ? ` Fuera de Santa Ana aplica envío desde ${formatPrice(outsideFee)}.` : " Envío gratis por defecto."}
          </p>

          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleConfirmManual} className="loc-modal__form">
            <label htmlFor="loc-dept-select" className="sr-only">
              Departamento
            </label>
            <select
              id="loc-dept-select"
              className="select"
              required
              value={currentValue}
              onChange={(e) => {
                setError("");
                setSelected(e.target.value);
              }}
            >
              <option value="">Selecciona un departamento...</option>
              {DEPARTAMENTOS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary btn-block" disabled={!currentValue}>
              <Check size={16} /> Confirmar departamento
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
