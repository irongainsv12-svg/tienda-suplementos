import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Check } from "lucide-react";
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

const GROUP_ORDER = ["General", "Estudiantes", "Grupal"];

function resolveEnrollment(plan, generalFee) {
  const hasSpecific = plan && plan.enrollment_fee !== null && plan.enrollment_fee !== undefined;
  const fee = hasSpecific ? Number(plan.enrollment_fee) : Number(generalFee) || 0;
  return Number.isFinite(fee) && fee > 0 ? fee : 0;
}

function enrollmentText(fee) {
  return fee <= 0 ? "Gratis" : formatPrice(fee);
}

export default function Gym() {
  const { settings, plans } = useStore();
  usePageMeta("Nuestro Gimnasio", "Gimnasio IronGain en Santa Ana, El Salvador. Horarios, ubicación y planes de mensualidad.");

  const generalFee = Number(settings.enrollment_fee) || 0;
  const enrollmentNote = settings.enrollment_fee_note || "";

  const groups = useMemo(() => {
    const seen = new Set();
    const list = [];
    plans.forEach((p) => {
      const g = cleanText(p.group_name || "General", 60) || "General";
      if (!seen.has(g)) {
        seen.add(g);
        list.push(g);
      }
    });
    return list.sort((a, b) => {
      const ia = GROUP_ORDER.indexOf(a);
      const ib = GROUP_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, "es");
    });
  }, [plans]);

  const [activeGroup, setActiveGroup] = useState("General");

  useEffect(() => {
    if (groups.length > 0 && !groups.includes(activeGroup)) {
      setActiveGroup(groups[0]);
    }
  }, [groups, activeGroup]);

  const visiblePlans = useMemo(
    () => plans.filter((p) => (cleanText(p.group_name || "General", 60) || "General") === activeGroup),
    [plans, activeGroup]
  );

  const planOptionValue = (p) => `${p.group_name || "General"} — ${p.name}`;

  const [form, setForm] = useState({
    name: "",
    phone: "",
    planKey: "",
    schedule: "Mañana (5:00 a.m. - 11:00 a.m.)",
    notes: "",
  });
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!form.planKey && plans.length > 0) {
      const first = plans.find((p) => p.is_featured) || plans[0];
      setForm((f) => ({ ...f, planKey: planOptionValue(first) }));
    }
  }, [plans, form.planKey]);

  const schedule = Array.isArray(settings.schedule) ? settings.schedule : [];
  const maps = safeUrl(settings.maps_url);

  const enroll = (plan) => {
    if (!plan) {
      return waLink(
        settings.whatsapp_number,
        `Hola IronGain SV, quiero información para inscribirme al gimnasio. Inscripción: ${enrollmentText(generalFee)}.`
      );
    }
    const g = plan.group_name || "General";
    const fee = resolveEnrollment(plan, generalFee);
    return waLink(
      settings.whatsapp_number,
      `Hola IronGain SV, quiero inscribirme al gimnasio.\nGrupo: ${g}\nPlan: ${plan.name} (${formatPrice(plan.price)} ${plan.period})\nInscripción: ${enrollmentText(fee)}`
    );
  };

  const onSelectPlan = (plan) => {
    setForm((f) => ({ ...f, planKey: planOptionValue(plan) }));
    const el = document.getElementById("inscripcion");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleEnrollSubmit = (e) => {
    e.preventDefault();
    const name = cleanText(form.name, 80);
    const phone = cleanText(form.phone, 20);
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

    const selectedPlan = plans.find((p) => planOptionValue(p) === form.planKey) || null;
    const groupLabel = selectedPlan?.group_name || "General";
    const planLabel = selectedPlan ? `${selectedPlan.name} (${formatPrice(selectedPlan.price)} ${selectedPlan.period})` : cleanText(form.planKey, 80) || "Por definir";
    const fee = resolveEnrollment(selectedPlan, generalFee);

    setFormError("");
    const lines = [
      "Hola IronGain SV, quiero inscribirme al gimnasio:",
      "",
      `Nombre: ${name}`,
      ...(phone ? [`Teléfono: ${phone}`] : []),
      `Grupo: ${groupLabel}`,
      `Plan de interés: ${planLabel}`,
      `Inscripción: ${enrollmentText(fee)}`,
      `Horario preferido: ${prefSchedule}`,
      ...(notes ? [`Objetivo / consulta: ${notes}`] : []),
    ];

    trackEvent("whatsapp_click", { meta: { source: "gym_form", group: groupLabel, plan: selectedPlan?.name || form.planKey } });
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
                href={enroll(null)}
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
          <div className="section-head" style={{ alignItems: "center" }}>
            <div>
              <h2 id="plans-title">Planes y pases</h2>
              <p>Precios en USD. Inscripción y pago directamente con nosotros por WhatsApp o en el gimnasio.</p>
            </div>

            <div className={`enroll-status ${generalFee <= 0 ? "is-free" : "is-paid"}`} role="status">
              {generalFee <= 0 ? (
                <span className="enroll-badge">INSCRIPCIÓN GRATIS</span>
              ) : (
                <span className="enroll-badge">Inscripción: {formatPrice(generalFee)}</span>
              )}
              {enrollmentNote && <small>{enrollmentNote}</small>}
            </div>
          </div>

          {groups.length > 1 && (
            <div className="plan-tabs" role="tablist" aria-label="Categorías de planes">
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  role="tab"
                  aria-selected={activeGroup === g}
                  className={`plan-tab ${activeGroup === g ? "on" : ""}`}
                  onClick={() => setActiveGroup(g)}
                >
                  {g === "General" ? "General (No Estudiantes)" : g}
                </button>
              ))}
            </div>
          )}

          <div className="plans-included" aria-label="Beneficios incluidos en todos los planes">
            <span className="plans-included__title">Todos los planes incluyen:</span>
            <ul>
              <li>
                <Check size={15} aria-hidden="true" /> Zona de peso libre y máquinas
              </li>
              <li>
                <Check size={15} aria-hidden="true" /> Área de cardio y spinning
              </li>
              <li>
                <Check size={15} aria-hidden="true" /> Asesoría básica de rutina
              </li>
            </ul>
          </div>

          {visiblePlans.length === 0 ? (
            <div className="empty">Pregunta por nuestros planes por WhatsApp.</div>
          ) : (
            <div className={`plans ${visiblePlans.length === 1 ? "plans--single" : ""}`}>
              {visiblePlans.map((pl) => {
                const planFee = resolveEnrollment(pl, generalFee);
                const groupName = pl.group_name || "General";
                const requirement =
                  groupName === "Estudiantes"
                    ? "Requisito: presentar carnet estudiantil vigente."
                    : groupName === "Grupal"
                    ? "Requisito: aplica al inscribirse en grupo de 4 personas."
                    : "";

                return (
                  <article key={pl.id} className={`plan ${pl.is_featured ? "plan--featured" : ""}`}>
                    <div className="plan__top">
                      <span className="eyebrow" style={{ margin: 0 }}>
                        {pl.is_featured ? "Más elegido" : groupName}
                      </span>
                      <span className={`plan__fee-tag ${planFee <= 0 ? "is-free" : ""}`}>
                        Inscripción: {enrollmentText(planFee)}
                      </span>
                    </div>
                    <h3>{pl.name}</h3>
                    <div className="plan__price">
                      {formatPrice(pl.price)}
                      <small>{pl.period}</small>
                    </div>
                    {pl.description && <p className="muted">{pl.description}</p>}
                    {requirement && <p className="plan__req">{requirement}</p>}
                    <div className="plan__actions">
                      <button
                        type="button"
                        className={`btn ${pl.is_featured ? "btn-primary" : "btn-outline"} btn-block`}
                        onClick={() => onSelectPlan(pl)}
                      >
                        Elegir este plan
                      </button>
                      <a
                        className="btn btn-wa btn-block"
                        href={enroll(pl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent("whatsapp_click", {
                            meta: { source: "gym_plan", group: groupName, plan: pl.name },
                          })
                        }
                      >
                        <WhatsAppIcon width="15" height="15" /> Pedir por WhatsApp
                      </a>
                    </div>
                  </article>
                );
              })}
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
            <div className={`enroll-status enroll-status--inline ${generalFee <= 0 ? "is-free" : "is-paid"}`}>
              <span className="enroll-badge">
                {generalFee <= 0 ? "INSCRIPCIÓN GRATIS" : `Inscripción: ${formatPrice(generalFee)}`}
              </span>
              {enrollmentNote && <small>{enrollmentNote}</small>}
            </div>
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
                  value={form.planKey}
                  onChange={(e) => setForm((f) => ({ ...f, planKey: e.target.value }))}
                >
                  {plans.map((pl) => {
                    const val = planOptionValue(pl);
                    return (
                      <option key={pl.id || val} value={val}>
                        {val} — {formatPrice(pl.price)}
                      </option>
                    );
                  })}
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
                  placeholder="Ej. Quiero empezar el lunes, llevo carnet estudiantil..."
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
