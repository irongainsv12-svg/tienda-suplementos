import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ZoomIn, X } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { useCart } from "../context/CartContext";
import Accordion from "../components/Accordion";
import ProductCard from "../components/ProductCard";
import { usePageMeta } from "../components/usePageMeta";
import { useOverlay } from "../components/useOverlay";
import { formatPrice } from "../lib/format";
import { WhatsAppIcon } from "../components/Icons";
import {
  getVariants,
  findVariant,
  variantPrice,
  variantStock,
  isOnSale,
  isInStock,
  firstAvailableVariant,
  parseBullets,
} from "../lib/products";
import { productMessage, waLink } from "../lib/whatsapp";
import { trackEvent } from "../lib/analytics";

export default function ProductDetail() {
  const { slug } = useParams();
  const { products, loading } = useStore();
  const product = products.find((p) => p.slug === slug);

  if (loading) {
    return (
      <div className="container" style={{ padding: "64px 24px" }}>
        <div className="skeleton" style={{ maxWidth: 520 }} />
      </div>
    );
  }
  if (!product) {
    return (
      <div className="container" style={{ padding: "96px 24px" }}>
        <div className="empty">
          <h3>Producto no encontrado</h3>
          <p>Puede que ya no esté disponible.</p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 20, flexWrap: "wrap" }}>
            <Link to="/suplementos" className="btn btn-primary">
              Ver suplementos
            </Link>
            <Link to="/maquinaria" className="btn btn-outline">
              Ver maquinaria
            </Link>
          </div>
        </div>
      </div>
    );
  }
  return <Detail key={product.id} product={product} />;
}

function Detail({ product }) {
  const { products, sections, settings, userDepartment } = useStore();
  const { add, openCart } = useCart();
  const variants = getVariants(product);
  const [variantName, setVariantName] = useState(() => firstAvailableVariant(product)?.name || "");
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  useOverlay(zoomOpen, () => setZoomOpen(false));

  const variant = variantName ? findVariant(product, variantName) : null;
  const price = variantPrice(product, variant, userDepartment);
  const stock = variantStock(product, variant);
  const available = variants.length ? stock > 0 : isInStock(product);
  const sale = isOnSale(product, price, userDepartment) && available;
  const customSection = product.section_slug ? sections.find((s) => s.slug === product.section_slug) : null;
  const typeLabel = customSection ? customSection.name : product.type === "machine" ? "Maquinaria" : "Suplementos";
  const typePath = customSection ? `/catalogo/${customSection.slug}` : product.type === "machine" ? "/maquinaria" : "/suplementos";
  const images = product.images.length ? product.images : ["/img/tub-black.jpg"];
  const qtyMax = Math.max(1, Math.min(stock || 1, 99));
  const safeQty = Math.min(qty, qtyMax);

  usePageMeta(`${product.brand} ${product.name}`, product.description.split("\n")[0].slice(0, 155));

  useEffect(() => {
    trackEvent("product_view", { product });
  }, [product.id]);

  const { intro, bullets } = parseBullets(product.description);
  const specEntries = Object.entries(product.specs || {}).filter(([, v]) => String(v).trim());
  const variantLabel = product.type === "machine" ? "Presentación" : "Sabor / presentación";

  const waHref = waLink(settings.whatsapp_number, productMessage({ product, variant: variantName, qty: safeQty, price }));

  const related = [
    ...products.filter((p) => p.id !== product.id && p.category === product.category),
    ...products.filter((p) => p.id !== product.id && p.category !== product.category && p.type === product.type),
  ].slice(0, 4);

  const onAdd = () => {
    if (add(product, variantName, safeQty)) openCart();
  };

  return (
    <>
      <div className="container" style={{ paddingTop: 24 }}>
        <div className="breadcrumb">
          <Link to="/">Inicio</Link> / <Link to={typePath}>{typeLabel}</Link> /{" "}
          <Link to={`${typePath}?categoria=${encodeURIComponent(product.category)}`}>{product.category}</Link>
        </div>
      </div>
      <div className="container pdp">
        <div className={`gallery ${images.length <= 1 ? "gallery--single" : ""}`}>
          {images.length > 1 && (
            <div className="gallery__thumbs">
              {images.map((src, i) => (
                <button
                  key={src + i}
                  type="button"
                  className={`gallery__thumb ${i === img ? "on" : ""}`}
                  onClick={() => setImg(i)}
                  aria-label={`Ver imagen ${i + 1}`}
                  aria-current={i === img}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
          <div
            className={`gallery__main ${product.type === "machine" ? "gallery__main--machine" : ""}`}
            role="button"
            tabIndex={0}
            aria-label={`Ampliar imagen de ${product.name}`}
            onClick={() => setZoomOpen(true)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setZoomOpen(true);
              }
            }}
          >
            <img src={images[img] || images[0]} alt={`${product.brand} ${product.name}`} />
            {!available && <span className="tag tag--out">Agotado</span>}
            {sale && <span className="tag tag--sale">Oferta</span>}
            <span className="gallery__zoom" aria-hidden="true">
              <ZoomIn size={16} />
            </span>
          </div>
        </div>

        {zoomOpen && (
          <div className="lightbox" role="dialog" aria-modal="true" aria-label={`Vista ampliada de ${product.name}`} onClick={() => setZoomOpen(false)}>
            <button type="button" className="icon-btn lightbox__close" aria-label="Cerrar vista ampliada" onClick={() => setZoomOpen(false)}>
              <X size={24} />
            </button>
            <img src={images[img] || images[0]} alt={`${product.brand} ${product.name}`} onClick={(e) => e.stopPropagation()} />
          </div>
        )}

        <div className="pdp__info">
          <div>
            <span className="pdp__brand">{product.brand}</span>
            <h1 className="pdp__title">{product.name}</h1>
          </div>

          <div className="price pdp__price" style={{ margin: 0 }}>
            <span className="price__now">{formatPrice(price)}</span>
            {sale && <span className="price__old">{formatPrice(product.compare_at_price)}</span>}
          </div>

          <span className={`stock ${available ? "stock--in" : "stock--out"}`}>
            {available ? (stock > 0 && stock <= 5 ? `En stock · quedan ${stock}` : "En stock") : "Agotado"}
          </span>

          {variants.length > 0 && (
            <div>
              <span className="field-label" id="variant-label">
                {variantLabel}: <b>{variantName}</b>
              </span>
              <div className="chips" role="radiogroup" aria-labelledby="variant-label">
                {variants.map((v) => {
                  const out = variantStock(product, v) <= 0;
                  return (
                    <button
                      key={v.name}
                      type="button"
                      role="radio"
                      aria-checked={v.name === variantName}
                      className={`chip ${v.name === variantName ? "on" : ""} ${out ? "out" : ""}`}
                      onClick={() => {
                        setVariantName(v.name);
                        setQty(1);
                      }}
                      title={out ? "Agotado" : undefined}
                    >
                      {v.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <span className="field-label">Cantidad</span>
            <div className="qty">
              <button type="button" aria-label="Restar uno" onClick={() => setQty(Math.max(1, safeQty - 1))} disabled={safeQty <= 1}>
                −
              </button>
              <output aria-live="polite">{safeQty}</output>
              <button type="button" aria-label="Sumar uno" onClick={() => setQty(Math.min(qtyMax, safeQty + 1))} disabled={!available || safeQty >= qtyMax}>
                +
              </button>
            </div>
          </div>

          <div className="pdp__buy">
            <button type="button" className="btn btn-primary" onClick={onAdd} disabled={!available} style={{ minHeight: 52 }}>
              {available ? "Agregar al carrito" : "Agotado"}
            </button>
            <a
              className="btn btn-wa"
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              style={{ minHeight: 52 }}
              onClick={() => trackEvent("whatsapp_click", { product, meta: { source: "detail", variant: variantName || null, qty: safeQty } })}
            >
              <WhatsAppIcon width="18" height="18" /> Pedir ahora por WhatsApp
            </a>
          </div>

          <Accordion
            items={[
              {
                title: "Descripción y beneficios",
                content: (
                  <>
                    {intro.map((t, i) => (
                      <p key={i}>{t}</p>
                    ))}
                    {bullets.length > 0 && (
                      <ul className="bullets">
                        {bullets.map((b) => (
                          <li key={b}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </>
                ),
              },
              {
                title: "Especificaciones",
                content: specEntries.length ? (
                  <table className="spec-table">
                    <tbody>
                      {specEntries.map(([k, v]) => (
                        <tr key={k}>
                          <th scope="row">{k}</th>
                          <td>{String(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null,
              },
              {
                title: "Envíos en El Salvador",
                content: <p>{settings.shipping_info}</p>,
              },
            ]}
          />
        </div>
      </div>

      {related.length > 0 && (
        <section className="section section--surface" aria-labelledby="rel-title">
          <div className="container">
            <div className="section-head">
              <h2 id="rel-title">Productos relacionados</h2>
            </div>
            <div className="product-grid">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
