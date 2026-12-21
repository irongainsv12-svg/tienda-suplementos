import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useStore } from "../context/StoreContext";
import { usePageMeta } from "../components/usePageMeta";
import { formatPrice } from "../lib/format";
import { cleanText, cleanMultiline, safeUrl } from "../lib/sanitize";
import { waLink } from "../lib/whatsapp";
import { WhatsAppIcon } from "../components/Icons";
import { trackEvent } from "../lib/analytics";

const PHOTOS = [
  { src: "/img/gym3.jpeg", alt: "Prensa, mancuernas y logo en pared del gimnasio IronGain", pos: "center 58%" },
  { src: "/img/gym1.jpeg", alt: "Torre de poleas y área de máquinas del gimnasio IronGain", pos: "center 60%" },
  { src: "/img/gym2.jpeg", alt: "Bicicletas de spinning y área de máquinas en IronGain SV", pos: "center 72%" },
];

export default function Gym() {
  const { settings, plans } = useStore();
  usePageMeta("Nuestro Gimnasio", "Gimnasio IronGain en Santa Ana, El Salvador. Horarios, ubicación y planes de mensualidad.");

  const [form, setForm] = useState({
    name: "",
    phone: "",
    plan: "Mensualidad",
    schedule: "Mañana (5:00 a.m. - 11:00 a.m.)",
    notes: "",
  });
  const [formError, setFormError] = useState("");

  const schedule = Array.isArray(settings.schedule) ? settings.schedule : [];
  const maps = safeUrl(settings.maps_url);
  const enroll = (name) =>
    waLink(
      settings.whatsapp_number,
      name ? `Hola IronGain SV, quiero inscribirme al gimnasio. Plan de interés: ${name}.` : "Hola IronGain SV, quiero información para inscribirme al gimnasio."
    );

  const onSelectPlan = (planName) => {
    setForm((f) => ({ ...f, plan: planName }));
    const el = document.getElementById("inscripcion");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleEnrollSubmit = (e) => {
    e.preventDefault();
    const name = cleanText(form.name, 80);
    const phone = cleanText(form.phone, 20);
    const plan = cleanText(form.plan, 60);
    const prefSchedule = cleanText(form.schedule, 60);
    const notes = cleanMultiline(form.notes, 300);

    if (!name) {
      setFormError("Ingresa tu nombre para enviar la solicitud.");
      toast.error("Ingresa tu nombre.");
      return;
    }
    if (phone && phone.replace(/\D/g, "").length < 8) {
      setFormError("Ingresa un número de teléfono válido (8 dígitos).");
      toast.error("Teléfono inválido.");
      return;
    }

    setFormError("");
    const lines = [
      "Hola IronGain SV, quiero inscribirme al gimnasio:",
      "",
      `Nombre: ${name}`,
      ...(phone ? [`Teléfono: ${phone}`] : []),
      `Plan de interés: ${plan}`,
      `Horario preferido: ${prefSchedule}`,
      ...(notes ? [`Objetivo / consulta: ${notes}`] : []),
    ];

    trackEvent("whatsapp_click", { meta: { source: "gym_form", plan } });
    toast.success("Abriendo WhatsApp con tu solicitud de inscripción...");
    window.open(waLink(settings.whatsapp_number, lines.join("\n")), "_blank", "noopener,noreferrer");
  };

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

      <section className="section section--tight gym-gallery-section" aria-label="Galería de instalaciones">
        <div className="container">
          <div className="gym-gallery">
            {PHOTOS.map((p) => (
              <div className="gym-gallery__item" key={p.src}>
                <img src={p.src} alt={p.alt} loading="lazy" style={{ objectPosition: p.pos }} />
              </div>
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
                  <button
                    type="button"
                    className={`btn ${pl.is_featured ? "btn-primary" : "btn-outline"}`}
                    onClick={() => onSelectPlan(pl.name)}
                  >
                    Elegir este plan
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="inscripcion" className="section section--surface" aria-labelledby="enroll-title">
        <div className="container gym-enroll">
          <div className="gym-enroll__info">
            <p className="eyebrow">Inscripción directa</p>
            <h2 id="enroll-title">Reserva tu cupo en Santa Ana</h2>
            <p className="muted">
              Completa tus datos y envía tu solicitud directo por WhatsApp para coordinar tu primer día, pase o mensualidad sin filas.
            </p>
            <ul className="bullets" style={{ marginTop: 18 }}>
              <li>Sin contratos forzosos ni cargos ocultos</li>
              <li>Área de peso libre, máquinas y cardio</li>
              <li>Asesoría básica incluida en mensualidad</li>
            </ul>
          </div>

          <form className="panel gym-enroll__form" onSubmit={handleEnrollSubmit} noValidate>
            {formError && (
              <div className="form-error" role="alert">
                {formError}
              </div>
            )}
            <div className="form-grid">
              <div className="field">
                <label htmlFor="gym-name">Nombre completo *</label>
                <input
                  id="gym-name"
                  className="input"
                  maxLength={80}
                  placeholder="Tu nombre"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="gym-phone">WhatsApp / Teléfono</label>
                <input
                  id="gym-phone"
                  className="input"
                  inputMode="tel"
                  maxLength={20}
                  placeholder="7650-5440"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div className="field">
                <label htmlFor="gym-plan">Plan de interés</label>
                <select
                  id="gym-plan"
                  className="select"
                  value={form.plan}
                  onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value }))}
                >
                  {(plans.length ? plans : [{ name: "Pase diario" }, { name: "Semana" }, { name: "Mensualidad" }, { name: "Trimestral" }]).map((pl) => (
                    <option key={pl.name} value={pl.name}>
                      {pl.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="gym-sched">Horario preferido</label>
                <select
                  id="gym-sched"
                  className="select"
                  value={form.schedule}
                  onChange={(e) => setForm((f) => ({ ...f, schedule: e.target.value }))}
                >
                  <option value="Mañana (5:00 a.m. - 11:00 a.m.)">Mañana (5:00 a.m. - 11:00 a.m.)</option>
                  <option value="Mediodía (11:00 a.m. - 4:00 p.m.)">Mediodía (11:00 a.m. - 4:00 p.m.)</option>
                  <option value="Tarde / noche (4:00 p.m. - 9:00 p.m.)">Tarde / noche (4:00 p.m. - 9:00 p.m.)</option>
                </select>
              </div>
              <div className="field full">
                <label htmlFor="gym-notes">Objetivo o consulta (opcional)</label>
                <textarea
                  id="gym-notes"
                  className="textarea"
                  rows={3}
                  maxLength={300}
                  placeholder="Ej. Quiero empezar el lunes, duda sobre asesoría..."
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-wa-solid btn-block" style={{ minHeight: 50 }}>
              <WhatsAppIcon width="18" height="18" /> Enviar inscripción por WhatsApp
            </button>
          </form>
        </div>
      </section>
    </>
  );
}
