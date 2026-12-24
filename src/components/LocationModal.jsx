import { useState } from "react";
import { MapPin, Loader2, X, Check } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "../context/StoreContext";
import { useCart } from "../context/CartContext";
import { useOverlay } from "./useOverlay";
import {
  DEPARTAMENTOS,
  geolocationErrorMessage,
  reverseGeocodeDepartment,
} from "../lib/locations";
import { formatPrice } from "../lib/format";

export default function LocationModal() {
  const { userDepartment, selectUserDepartment, locationModalOpen, closeLocationModal, settings } = useStore();
  const { updateMeta } = useCart();

  const [selected, setSelected] = useState(userDepartment || "");
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState("");

  useOverlay(locationModalOpen, closeLocationModal);

  if (!locationModalOpen) return null;

  const outsideFee = Math.max(0, Number(settings.outside_santa_ana_fee) || 0);

  const handleUseGps = () => {
    setGpsError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Tu navegador no soporta geolocalización. Selecciona tu departamento abajo.");
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        updateMeta({ coords: { lat, lng } });

        const dept = await reverseGeocodeDepartment(lat, lng);
        setGpsBusy(false);

        if (dept) {
          selectUserDepartment(dept, "gps");
          updateMeta({ department: dept });
          toast.success(`Ubicación detectada: ${dept}`);
          closeLocationModal();
        } else {
          setGpsError("Ubicación GPS guardada, pero no pudimos identificar el departamento automáticamente. Elígelo abajo.");
        }
      },
      (err) => {
        setGpsBusy(false);
        setGpsError(geolocationErrorMessage(err));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleConfirmManual = (e) => {
    e.preventDefault();
    const dept = selected || userDepartment;
    if (!dept) {
      setGpsError("Selecciona un departamento para continuar.");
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
            <h2 id="loc-modal-title">¿Dónde te entregamos?</h2>
          </div>
          <button type="button" className="icon-btn" onClick={closeLocationModal} aria-label="Cerrar selector de ubicación">
            <X size={20} />
          </button>
        </div>

        <div className="loc-modal__body">
          <p className="muted" style={{ fontSize: 14 }}>
            Elige tu departamento para calcular el costo de envío antes de armar tu pedido.
            {outsideFee > 0 ? ` En Santa Ana el retiro/entrega local es $0.00; fuera de Santa Ana desde ${formatPrice(outsideFee)}.` : ""}
          </p>

          <button type="button" className="btn btn-outline btn-block" onClick={handleUseGps} disabled={gpsBusy}>
            {gpsBusy ? <Loader2 size={16} className="spin" /> : <MapPin size={16} style={{ color: "var(--gold)" }} />}
            {gpsBusy ? "Detectando tu ubicación..." : "Usar mi ubicación actual"}
          </button>

          {gpsError && (
            <div className="form-error" role="alert">
              {gpsError}
            </div>
          )}

          <div className="loc-modal__divider">
            <span>o elige tu departamento</span>
          </div>

          <form onSubmit={handleConfirmManual} className="loc-modal__form">
            <label htmlFor="loc-dept-select" className="sr-only">
              Departamento
            </label>
            <select
              id="loc-dept-select"
              className="select"
              value={selected || userDepartment}
              onChange={(e) => {
                setGpsError("");
                setSelected(e.target.value);
              }}
            >
              <option value="">Selecciona un departamento...</option>
              {DEPARTAMENTOS.map((d) => (
                <option key={d} value={d}>
                  {d} {d === "Santa Ana" ? "(Entrega local / retiro $0.00)" : ""}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary btn-block" disabled={!(selected || userDepartment)}>
              <Check size={16} /> Confirmar departamento
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
