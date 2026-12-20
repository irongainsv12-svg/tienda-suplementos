import { useState } from "react";
import { Link } from "react-router-dom";
import { Dumbbell, ArrowLeft, CheckCircle2 } from "lucide-react";
import { usePageMeta } from "../components/usePageMeta";

const TARGET_REPS = 5;

export default function NotFound() {
  usePageMeta("Página no encontrada", "Esta ruta no existe en IronGain SV.");
  const [reps, setReps] = useState(0);
  const done = reps >= TARGET_REPS;
  const pct = Math.min(100, Math.round((reps / TARGET_REPS) * 100));

  const addRep = () => {
    if (!done) setReps((r) => Math.min(TARGET_REPS, r + 1));
  };

  return (
    <section className="notfound container" aria-labelledby="nf-title">
      <div className="notfound__box">
        <span className="notfound__code" aria-hidden="true">
          404
        </span>
        <p className="eyebrow" style={{ marginBottom: 10 }}>
          Serie interrumpida
        </p>
        <h1 id="nf-title" className="notfound__title">
          ¡Te saliste de la serie! Esta página no existe, pero tus ganancias sí.
        </h1>
        <p className="muted notfound__sub">
          El enlace que abriste se movió o nunca estuvo en la barra. Completa la serie rápida para volver al catálogo.
        </p>

        <div className="rep-card" role="region" aria-label="Mini reto de 5 repeticiones">
          <div className="rep-card__head">
            <span>
              <Dumbbell size={16} aria-hidden="true" /> Reto de recuperación
            </span>
            <strong>
              {reps} / {TARGET_REPS} reps
            </strong>
          </div>

          <div className="rep-bar" role="progressbar" aria-valuenow={reps} aria-valuemin={0} aria-valuemax={TARGET_REPS}>
            <div className="rep-bar__fill" style={{ width: `${pct}%` }} />
          </div>

          {!done ? (
            <>
              <p className="rep-card__hint">Mientras volvés, completá 5 reps haciendo clic aquí:</p>
              <button type="button" className="btn btn-outline btn-block rep-btn" onClick={addRep}>
                <Dumbbell size={16} aria-hidden="true" /> Hacer 1 rep ({TARGET_REPS - reps} restantes)
              </button>
            </>
          ) : (
            <div className="rep-done">
              <p className="rep-done__msg">
                <CheckCircle2 size={18} aria-hidden="true" /> Serie completada. La disciplina no se negocia: el catálogo te espera.
              </p>
              <Link to="/" className="btn btn-primary btn-block rep-cta">
                <ArrowLeft size={16} aria-hidden="true" /> Volver al catálogo
              </Link>
            </div>
          )}
        </div>

        {!done && (
          <div className="notfound__links">
            <Link to="/" className="link-arrow">
              Volver al inicio
            </Link>
            <Link to="/suplementos" className="link-arrow">
              Ver suplementos
            </Link>
            <Link to="/maquinaria" className="link-arrow">
              Ver maquinaria
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
