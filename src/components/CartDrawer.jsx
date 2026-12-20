import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import { formatPrice } from "../lib/format";
import { cartMessage, waLink } from "../lib/whatsapp";
import { cleanText, cleanMultiline } from "../lib/sanitize";
import { CloseIcon, WhatsAppIcon } from "./Icons";
import { useOverlay } from "./useOverlay";
import { trackEvent } from "../lib/analytics";

const DESTINOS = [
  "Santa Ana",
  "San Salvador",
  "Sonsonate",
  "La Libertad",
  "Ahuachapán",
  "Chalatenango",
  "Cuscatlán",
  "La Paz",
  "Cabañas",
  "San Vicente",
  "Usulután",
  "San Miguel",
  "Morazán",
  "La Unión",
  "Envío por correo",
];

export default function CartDrawer() {
  const { lines, count, subtotal, meta, updateMeta, setQty, remove, clear, open, closeCart } = useCart();
  const { settings } = useStore();
  useOverlay(open, closeCart);

  if (!open) return null;

  const valid = lines.filter((l) => !l.unavailable);
  const href = valid.length
    ? waLink(
        settings.whatsapp_number,
        cartMessage({
          lines: valid,
          subtotal,
          note: cleanMultiline(meta.note, 300),
          city: cleanText(meta.city, 80),
        })
      )
    : null;

  return (
    <>
      <div className="overlay" onClick={closeCart} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Carrito de compras">
        <div className="drawer__head">
          <h2>Carrito ({count})</h2>
          <button type="button" className="icon-btn" onClick={closeCart} aria-label="Cerrar carrito">
            <CloseIcon />
          </button>
        </div>

        <div className="drawer__body">
          {lines.length === 0 ? (
            <div className="drawer__empty">
              <p>Tu carrito está vacío.</p>
              <Link to="/suplementos" className="btn btn-primary" onClick={closeCart}>
                Ver suplementos
              </Link>
              <Link to="/maquinaria" className="link-arrow" onClick={closeCart}>
                Ver maquinaria
              </Link>
            </div>
          ) : (
            lines.map((l) => (
              <div className="line" key={l.key}>
                <img className="line__img" src={l.image} alt="" />
                <div>
                  <Link to={`/producto/${l.product.slug}`} className="line__name" onClick={closeCart}>
                    {l.product.name}
                  </Link>
                  <div className="line__meta">
                    {l.product.brand}
                    {l.variant ? ` · ${l.variant}` : ""}
                  </div>
                  {l.unavailable && <div className="line__warn">Agotado. No se incluye en el pedido.</div>}
                  <div className="line__row">
                    <div className="qty qty--sm">
                      <button type="button" aria-label="Restar uno" onClick={() => setQty(l.key, l.qty - 1)} disabled={l.qty <= 1}>
                        −
                      </button>
                      <output aria-live="polite">{l.qty}</output>
                      <button type="button" aria-label="Sumar uno" onClick={() => setQty(l.key, l.qty + 1)} disabled={l.qty >= l.stock}>
                        +
                      </button>
                    </div>
                    <span className="line__price">{formatPrice(l.price * l.qty)}</span>
                  </div>
                  <button type="button" className="line__remove" onClick={() => remove(l.key)}>
                    Eliminar
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {lines.length > 0 && (
          <div className="drawer__foot">
            <div className="field">
              <label htmlFor="cart-city">Departamento o forma de envío (opcional)</label>
              <input
                id="cart-city"
                className="input"
                list="destinos"
                maxLength={80}
                placeholder="Santa Ana, San Salvador, envío por correo"
                value={meta.city}
                onChange={(e) => updateMeta({ city: e.target.value })}
              />
              <datalist id="destinos">
                {DESTINOS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="cart-note">Nota para el pedido (opcional)</label>
              <textarea
                id="cart-note"
                className="textarea"
                rows={2}
                maxLength={300}
                placeholder="Dirección, horario de retiro, dudas"
                value={meta.note}
                onChange={(e) => updateMeta({ note: e.target.value })}
              />
              <small>{meta.note.length}/300</small>
            </div>
            <div className="subtotal">
              <span>Subtotal estimado</span>
              <strong>{formatPrice(subtotal)}</strong>
            </div>
            <small className="muted">El envío y la disponibilidad se confirman por WhatsApp.</small>
            <a
              className={`btn btn-wa-solid btn-block ${href ? "" : "is-disabled"}`}
              href={href || undefined}
              aria-disabled={!href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!href) e.preventDefault();
                else trackEvent("whatsapp_click", { meta: { source: "cart", count, subtotal } });
              }}
            >
              <WhatsAppIcon width="18" height="18" /> Enviar pedido por WhatsApp
            </a>
            <button type="button" className="line__remove" onClick={clear}>
              Vaciar carrito
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
