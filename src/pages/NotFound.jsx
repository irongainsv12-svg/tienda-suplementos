import { useState } from "react";
import { Link } from "react-router-dom";
import { Dumbbell, ArrowLeft, CheckCircle2 } from "lucide-react";
import { usePageMeta } from "../components/usePageMeta";

const TARGET_REPS = 5;

function LifterIllustration({ pulse, done }) {
  const stateClass = done ? "is-done" : pulse > 0 ? "is-pressing" : "";

  return (
    <div className={`lifter-stage ${done ? "is-done" : ""}`} aria-hidden="true">
      {pulse > 0 && (
        <span key={`pop-${pulse}`} className="rep-float">
          {done ? "¡5/5!" : "+1 REP"}
        </span>
      )}

      <svg
        key={done ? "done" : `rep-${pulse}`}
        className={`lifter-svg ${stateClass}`}
        viewBox="0 0 180 150"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Piso del gimnasio */}
        <line x1="28" y1="138" x2="152" y2="138" stroke="#262626" strokeWidth="2" />

        {/* Piernas */}
        <path d="M77 96 L71 136 M103 96 L109 136" stroke="#F5F5F5" strokeWidth="5" strokeLinecap="square" />
        <path d="M64 136 H75 M105 136 H116" stroke="#C9A227" strokeWidth="4" strokeLinecap="square" />

        {/* Torso y cabeza (leve impulso al empujar) */}
        <g className="lifter__body">
          {/* Torso */}
          <path d="M72 58 L108 58 L103 98 L77 98 Z" fill="#1A1A1A" stroke="#F5F5F5" strokeWidth="2.5" />
          {/* Cinturón de levantamiento dorado */}
          <rect x="76" y="88" width="28" height="7" fill="#C9A227" />
          {/* Cabeza */}
          <circle cx="90" cy="40" r="10" fill="#141414" stroke="#F5F5F5" strokeWidth="2.5" />
          <line x1="81" y1="37" x2="99" y2="37" stroke="#C9A227" strokeWidth="2.5" />
        </g>

        {/* Brazos y barra olímpica */}
        <g className="lifter__rig">
          {/* Brazos */}
          <path className="lifter__arms" d="M72 60 L58 46 M108 60 L122 46" stroke="#F5F5F5" strokeWidth="4.5" strokeLinecap="square" />
          {/* Barra olímpica */}
          <line x1="24" y1="44" x2="156" y2="44" stroke="#F5F5F5" strokeWidth="3.5" strokeLinecap="square" />
          {/* Topes */}
          <rect x="37" y="40" width="4" height="8" fill="#A3A3A3" />
          <rect x="139" y="40" width="4" height="8" fill="#A3A3A3" />
          {/* Discos internos dorados */}
          <rect className="lifter__plate" x="29" y="30" width="7" height="28" fill="#C9A227" stroke="#0A0A0A" strokeWidth="1" />
          <rect className="lifter__plate" x="144" y="30" width="7" height="28" fill="#C9A227" stroke="#0A0A0A" strokeWidth="1" />
          {/* Discos externos */}
          <rect x="23" y="34" width="5" height="20" fill="#F5F5F5" />
          <rect x="152" y="34" width="5" height="20" fill="#F5F5F5" />
        </g>
      </svg>
    </div>
  );
}

export default function NotFound() {
  usePageMeta("Página no encontrada", "Esta ruta no existe en IronGain SV.");
  const [reps, setReps] = useState(0);
  const [pulse, setPulse] = useState(0);
  const done = reps >= TARGET_REPS;
  const pct = Math.min(100, Math.round((reps / TARGET_REPS) * 100));

  const addRep = () => {
    if (done) return;
    setReps((r) => Math.min(TARGET_REPS, r + 1));
    setPulse((p) => p + 1);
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
          El enlace que abriste se movió o nunca estuvo en la barra. Completá la serie rápida para volver al catálogo.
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

          <LifterIllustration pulse={pulse} done={done} />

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
