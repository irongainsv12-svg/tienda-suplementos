import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { usePageMeta } from "../components/usePageMeta";
import { formatPrice } from "../lib/format";
import { safeUrl } from "../lib/sanitize";
import { waLink } from "../lib/whatsapp";
import { WhatsAppIcon } from "../components/Icons";
import { trackEvent } from "../lib/analytics";

const PHOTOS = [
  { src: "/img/gym3.jpeg", alt: "Prensa, mancuernas y logo en pared del gimnasio IronGain", pos: "center 44%" },
  { src: "/img/gym1.jpeg", alt: "Torre de poleas y área de máquinas del gimnasio IronGain", pos: "center 52%" },
  { src: "/img/gym2.jpeg", alt: "Bicicletas de spinning y área de máquinas en IronGain SV", pos: "center 65%" },
];

export default function Gym() {
  const { settings, plans } = useStore();
  usePageMeta("Nuestro Gimnasio", "Gimnasio IronGain en Santa Ana, El Salvador. Horarios, ubicación y planes de mensualidad.");
  const schedule = Array.isArray(settings.schedule) ? settings.schedule : [];
  const maps = safeUrl(settings.maps_url);
  const enroll = (name) =>
    waLink(
      settings.whatsapp_number,
      name ? `Hola IronGain SV, quiero inscribirme al gimnasio. Plan de interés: ${name}.` : "Hola IronGain SV, quiero información para inscribirme al gimnasio."
    );

  return (
    <>
      <div className="page-head">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">Inicio</Link> / Nuestro Gimnasio
          </div>
          <h1>Nuestro Gimnasio</h1>
          <p>Gimnasio IronGain en Santa Ana. Zona de peso libre, máquinas y asesoría básica de rutina.</p>
        </div>
      </div>

      <section className="section section--tight">
        <div className="container">
          <div className="gym-gallery">
            {PHOTOS.map((p) => (
              <img key={p.src} src={p.src} alt={p.alt} loading="lazy" style={{ objectPosition: p.pos }} />
            ))}
          </div>
        </div>
      </section>

      <section className="section section--surface section--tight">
        <div className="container two-col">
          <div>
            <h2 style={{ fontSize: 32, fontWeight: 700 }}>Horarios</h2>
            <dl className="info-list">
              {schedule.map((s, i) => (
                <div key={i}>
                  <dt>{s.days}</dt>
                  <dd>{s.hours}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h2 style={{ fontSize: 32, fontWeight: 700 }}>Ubicación</h2>
            <dl className="info-list">
              <div>
                <dt>Dirección</dt>
                <dd>{settings.address}</dd>
              </div>
            </dl>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {maps && (
                <a className="btn btn-outline" href={maps} target="_blank" rel="noopener noreferrer">
                  Abrir en Google Maps
                </a>
              )}
              <a
                className="btn btn-wa"
                href={enroll("")}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent("whatsapp_click", { meta: { source: "gym_info" } })}
              >
                <WhatsAppIcon width="16" height="16" /> Consultar por WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="plans-title">
        <div className="container">
          <div className="section-head">
            <div>
              <h2 id="plans-title">Planes y pases</h2>
              <p>Precios en USD. Inscripción y pago directamente con nosotros por WhatsApp o en el gimnasio.</p>
            </div>
          </div>
          {plans.length === 0 ? (
            <div className="empty">Pregunta por nuestros planes por WhatsApp.</div>
          ) : (
            <div className="plans">
              {plans.map((pl) => (
                <article key={pl.id} className={`plan ${pl.is_featured ? "plan--featured" : ""}`}>
                  {pl.is_featured && <span className="eyebrow" style={{ margin: 0 }}>Más elegido</span>}
                  <h3>{pl.name}</h3>
                  <div className="plan__price">
                    {formatPrice(pl.price)}
                    <small>{pl.period}</small>
                  </div>
                  {pl.description && <p className="muted">{pl.description}</p>}
                  {Array.isArray(pl.features) && pl.features.length > 0 && (
                    <ul className="bullets">
                      {pl.features.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  )}
                  <a
                    className={`btn ${pl.is_featured ? "btn-wa-solid" : "btn-wa"}`}
                    href={enroll(pl.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent("whatsapp_click", { meta: { source: "gym_plan", plan: pl.name } })}
                  >
                    Inscribirme por WhatsApp
                  </a>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
