import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { displayPhone } from "../lib/format";
import { waLinkPlain } from "../lib/whatsapp";
import { safeUrl } from "../lib/sanitize";
import { InstagramIcon, WhatsAppIcon } from "./Icons";

export default function Footer() {
  const { settings } = useStore();
  const schedule = Array.isArray(settings.schedule) ? settings.schedule : [];
  const insta = safeUrl(settings.instagram_url) || "https://www.instagram.com/iron_gainsv/";
  const maps = safeUrl(settings.maps_url);
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div>
          <Link to="/" className="logo logo--footer" aria-label="IronGain SV">
            <img src="/img/logo.jpeg" alt="IronGain SV" className="logo__img logo__img--footer" />
          </Link>
          <p className="footer__about">
            Nutrición deportiva y suplementos de calidad. Maquinaria de gimnasio. Envíos a todo El Salvador. Gimnasio en Santa Ana.
          </p>
        </div>
        <div>
          <h4>Tienda</h4>
          <ul>
            <li>
              <Link to="/">Inicio</Link>
            </li>
            <li>
              <Link to="/suplementos">Suplementos</Link>
            </li>
            <li>
              <Link to="/maquinaria">Maquinaria</Link>
            </li>
            <li>
              <Link to="/gimnasio">Nuestro Gimnasio</Link>
            </li>
          </ul>
          <h4 style={{ marginTop: 24 }}>Categorías</h4>
          <ul>
            {["Proteínas", "Creatina", "Pre-entrenos", "Aminoácidos", "Vitaminas"].map((c) => (
              <li key={c}>
                <Link to={`/suplementos?categoria=${encodeURIComponent(c)}`}>{c}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Visítanos</h4>
          <ul>
            <li>
              {maps ? (
                <a href={maps} target="_blank" rel="noopener noreferrer">
                  {settings.address}
                </a>
              ) : (
                settings.address
              )}
            </li>
          </ul>
          <h4 style={{ marginTop: 24 }}>Horarios</h4>
          <ul>
            {schedule.map((s, i) => (
              <li key={i}>
                {s.days}: {s.hours}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4>Contacto</h4>
          <ul>
            <li>
              <a href={waLinkPlain(settings.whatsapp_number)} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                <WhatsAppIcon width="16" height="16" /> WhatsApp {displayPhone(settings.whatsapp_number)}
              </a>
            </li>
            <li>
              <a href={insta} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                <InstagramIcon width="16" height="16" /> @iron_gainsv
              </a>
            </li>
          </ul>
          <p className="footer__about" style={{ marginTop: 16 }}>
            Los pedidos se confirman por WhatsApp. Precios en dólares estadounidenses (USD).
          </p>
        </div>
      </div>
      <div className="container footer__bottom">
        <span>© {new Date().getFullYear()} IronGain SV. Santa Ana, El Salvador.</span>
        <Link to="/admin">Acceso administración</Link>
      </div>
    </footer>
  );
}
