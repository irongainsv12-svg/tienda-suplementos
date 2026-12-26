import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";
import { usePageMeta } from "../components/usePageMeta";
import { DEFAULT_HOME_CATEGORIES } from "../data/fallbackData";
import { formatPrice, displayPhone } from "../lib/format";
import { isInStock, minPrice, parseBullets } from "../lib/products";
import { safeUrl } from "../lib/sanitize";
import { waLink } from "../lib/whatsapp";

export default function Home() {
  const { products, settings, plans, loading, userDepartment } = useStore();
  usePageMeta(
    "",
    "Nutrición deportiva y suplementos de calidad. Maquinaria de gimnasio. Envíos a todo El Salvador. Gimnasio en Santa Ana."
  );

  const featured = [...products.filter((p) => p.type === "supplement" && p.is_featured)]
    .sort((a, b) => Number(isInStock(b)) - Number(isInStock(a)))
    .slice(0, 8);

  const countFor = (cat) => {
    const rawSlug =
      cat.section_slug ||
      (typeof cat.to === "string" && cat.to.startsWith("/catalogo/") ? cat.to.slice("/catalogo/".length).split("?")[0] : "");
    if (rawSlug) {
      return products.filter((p) => {
        if (p.section_slug) return p.section_slug === rawSlug;
        if (rawSlug === "suplementos") return p.type === "supplement";
        if (rawSlug === "maquinaria") return p.type === "machine";
        return false;
      }).length;
    }
    if (cat.category === "Maquinaria") {
      return products.filter((p) => p.type === "machine" || p.section_slug === "maquinaria" || p.category === "Maquinaria").length;
    }
    return products.filter((p) => p.category === cat.category).length;
  };

  const rawCategories = Array.isArray(settings.home_categories) ? settings.home_categories : DEFAULT_HOME_CATEGORIES;

  const visibleCategories = rawCategories
    .filter((c) => c && c.visible !== false)
    .map((c) => {
      const catName = c.category || c.label || "";
      const assigned = c.product_id ? products.find((p) => p.id === c.product_id) : null;
      const img = assigned?.images?.[0] || safeUrl(c.custom_img) || c.default_img || "/img/tub-white.jpg";
      return {
        key: c.id || catName,
        category: catName,
        section_slug: c.section_slug || "",
        label: c.label || catName,
        to: c.to || `/suplementos?categoria=${encodeURIComponent(catName)}`,
        cls: c.cls || "",
        img,
      };
    });

  const machine =
    products.find((p) => p.slug === "maquina-4-estaciones-matrix") ||
    products.filter((p) => p.type === "machine" && p.is_featured)[0] ||
    products.find((p) => p.type === "machine");

  const schedule = Array.isArray(settings.schedule) ? settings.schedule : [];
  const maps = safeUrl(settings.maps_url);
  const machineBullets = machine ? parseBullets(machine.description).bullets.slice(0, 3) : [];

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="container">
          <div className="hero__content">
            <p className="eyebrow">Santa Ana, El Salvador</p>
            <h1 id="hero-title">Suplementos y maquinaria de gimnasio</h1>
            <p>Nutrición deportiva y suplementos de calidad. Envíos a todo El Salvador. Gimnasio en Santa Ana.</p>
            <div className="hero__cta">
              <Link to="/suplementos" className="btn btn-primary">
                Ver suplementos
              </Link>
              <Link to="/maquinaria" className="btn btn-light">
                Ver maquinaria
              </Link>
            </div>
            <div className="hero__meta">
              <div>
                <strong>Envíos</strong>A los 14 departamentos
              </div>
              <div>
                <strong>Retiro</strong>En Santa Ana
              </div>
              <div>
                <strong>Pedidos</strong>
                {displayPhone(settings.whatsapp_number)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {visibleCategories.length > 0 && (
        <section className="section section--tight" aria-labelledby="cats-title">
          <div className="container">
            <div className="section-head">
              <div>
                <h2 id="cats-title">Categorías</h2>
                <p>Encuentra lo que necesitas por objetivo.</p>
              </div>
            </div>
            <div className="cat-grid">
              {visibleCategories.map((c) => {
                const total = countFor(c);
                return (
                  <Link key={c.key} to={c.to} className={`cat-tile ${c.cls}`}>
                    <img src={c.img} alt={c.label} loading="lazy" />
                    <div>
                      <div>
                        <h3>{c.label}</h3>
                        <small>
                          {total} {total === 1 ? "producto" : "productos"}
                        </small>
                      </div>
                      <span className="arrow" aria-hidden="true">
                        →
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="section section--surface" aria-labelledby="feat-title">
        <div className="container">
          <div className="section-head">
            <div>
              <h2 id="feat-title">Más vendidos</h2>
              <p>Los suplementos que más pide nuestra clientela.</p>
            </div>
            <Link to="/suplementos" className="link-arrow">
              Ver todo
            </Link>
          </div>
          {loading ? (
            <div className="product-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <div className="skeleton" key={i} />
              ))}
            </div>
          ) : (
            <div className="product-grid">
              {featured.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>

      {machine && (
        <section className="section" aria-labelledby="promo-title">
          <div className="container">
            <div className="promo">
              <div className="promo__media">
                <img src={machine.images?.[0]} alt={`${machine.brand} ${machine.name}`} loading="lazy" />
              </div>
              <div className="promo__body">
                <p className="eyebrow" style={{ margin: 0 }}>
                  Maquinaria
                </p>
                <h2 id="promo-title">
                  {machine.name} {machine.brand}
                </h2>
                <div className="promo__price">{formatPrice(minPrice(machine, userDepartment))}</div>
                {machineBullets.length > 0 && (
                  <ul className="promo__list">
                    {machineBullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
                <div className="promo__cta">
                  <Link to="/maquinaria" className="btn btn-primary">
                    Ver maquinaria
                  </Link>
                  <Link to={`/producto/${machine.slug}`} className="btn btn-outline">
                    Ver esta máquina
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section section--surface" aria-labelledby="gym-title">
        <div className="container gym-block">
          <div className="gym-block__photos">
            <img src="/img/gym3.jpeg" alt="Prensa, mancuernas y logo en pared del gimnasio IronGain en Santa Ana" loading="lazy" className="gym-photo--wall" />
            <img src="/img/gym1.jpeg" alt="Torre de poleas y máquinas del gimnasio IronGain" loading="lazy" className="gym-photo--cables" />
          </div>
          <div>
            <p className="eyebrow">Gimnasio IronGain</p>
            <h2 id="gym-title" style={{ fontSize: "clamp(30px,4vw,48px)", fontWeight: 700 }}>
              Entrena en Santa Ana
            </h2>
            <p className="muted" style={{ marginTop: 14, maxWidth: 480 }}>
              Además de la tienda, operamos nuestro propio gimnasio con zona de peso libre y máquinas. Pase diario, semanal y mensualidad.
            </p>
            <dl className="info-list">
              <div>
                <dt>Ubicación</dt>
                <dd>{maps ? <a href={maps} target="_blank" rel="noopener noreferrer" style={{ color: "var(--gold)" }}>{settings.address}</a> : settings.address}</dd>
              </div>
              {schedule.map((s, i) => (
                <div key={i}>
                  <dt>{s.days}</dt>
                  <dd>{s.hours}</dd>
                </div>
              ))}
              {plans[0] && (
                <div>
                  <dt>Desde</dt>
                  <dd>
                    {formatPrice(Math.min(...plans.map((p) => Number(p.price))))}
                  </dd>
                </div>
              )}
            </dl>
            <div className="hero__cta" style={{ marginTop: 0 }}>
              <Link to="/gimnasio" className="btn btn-primary">
                Ver el gimnasio
              </Link>
              <a
                className="btn btn-wa"
                href={waLink(settings.whatsapp_number, "Hola IronGain SV, quiero información para inscribirme al gimnasio.")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Inscribirme por WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
