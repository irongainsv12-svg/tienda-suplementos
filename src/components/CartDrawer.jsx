import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import { formatPrice } from "../lib/format";
import { cartMessage, waLink } from "../lib/whatsapp";
import { cleanMultiline } from "../lib/sanitize";
import { DEPARTAMENTOS, calculateCartShipping } from "../lib/locations";
import { CloseIcon, WhatsAppIcon } from "./Icons";
import { useOverlay } from "./useOverlay";
import { trackEvent } from "../lib/analytics";

export default function CartDrawer() {
  const { lines, count, subtotal, meta, updateMeta, setQty, remove, clear, open, closeCart } = useCart();
  const { settings, selectUserDepartment } = useStore();
  const deptRef = useRef(null);
  const addressRef = useRef(null);
  const [deptError, setDeptError] = useState(false);
  const [addressError, setAddressError] = useState(false);

  useOverlay(open, closeCart);

  if (!open) return null;

  const valid = lines.filter((l) => !l.unavailable);
  const dept = DEPARTAMENTOS.includes(meta.department) ? meta.department : "";
  const address = cleanMultiline(meta.address, 300);
  const outsideFee = Math.max(0, Number(settings.outside_santa_ana_fee) || 0);
  const { shippingFee } = calculateCartShipping(valid, dept, outsideFee);
  const total = subtotal + shippingFee;

  const canSend = valid.length > 0 && !!dept && address.trim().length > 0;
  const href = canSend
    ? waLink(
        settings.whatsapp_number,
        cartMessage({
          lines: valid,
          subtotal,
          shippingFee,
          total,
          department: dept,
          address,
          note: cleanMultiline(meta.note, 300),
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

        <div className="drawer__scroll">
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
                    {dept && dept !== "Santa Ana" && l.product.shipping_fee_outside != null && Number(l.product.shipping_fee_outside) > 0 && (
                      <div className="line__meta" style={{ color: "var(--gold)" }}>
                        Envío específico: {formatPrice(l.product.shipping_fee_outside)} c/u
                      </div>
                    )}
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
                <label htmlFor="cart-dept">Departamento *</label>
                <select
                  ref={deptRef}
                  id="cart-dept"
                  className={`select ${deptError && !dept ? "is-invalid" : ""}`}
                  value={dept}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDeptError(false);
                    updateMeta({ department: val });
                    if (val) selectUserDepartment(val, "manual");
                  }}
                  required
                >
                  <option value="">Selecciona tu departamento...</option>
                  {DEPARTAMENTOS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                {deptError && !dept && <small className="field-err">Selecciona un departamento para calcular tu pedido.</small>}
              </div>

              <div className="field">
                <label htmlFor="cart-address">Dirección completa de entrega *</label>
                <textarea
                  ref={addressRef}
                  id="cart-address"
                  className={`textarea ${addressError && !address.trim() ? "is-invalid" : ""}`}
                  rows={2}
                  maxLength={300}
                  placeholder="Municipio/distrito, colonia/calle, número de casa y punto de referencia"
                  value={meta.address}
                  onChange={(e) => {
                    setAddressError(false);
                    updateMeta({ address: e.target.value });
                  }}
                  required
                />
                {addressError && !address.trim() && (
                  <small className="field-err">Ingresa tu dirección completa de entrega antes de enviar el pedido.</small>
                )}
              </div>

              <div className="field">
                <label htmlFor="cart-note">Nota para el pedido (opcional)</label>
                <textarea
                  id="cart-note"
                  className="textarea"
                  rows={2}
                  maxLength={300}
                  placeholder="Horario de entrega/retiro o indicaciones extra"
                  value={meta.note}
                  onChange={(e) => updateMeta({ note: e.target.value })}
                />
                <small>{meta.note.length}/300</small>
              </div>

              <div className="cart-summary">
                <div className="cart-summary__row">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {dept && (
                  <div className="cart-summary__row">
                    <span>{shippingFee > 0 ? "Envío fuera de Santa Ana" : "Envío"}</span>
                    <span className={shippingFee === 0 ? "is-free" : ""}>
                      {shippingFee > 0 ? formatPrice(shippingFee) : "Envío gratis"}
                    </span>
                  </div>
                )}
                {dept && dept !== "Santa Ana" && shippingFee > 0 && settings.shipping_note && (
                  <small className="muted">{settings.shipping_note}</small>
                )}
                <div className="subtotal" style={{ marginTop: 4 }}>
                  <span>Total del pedido</span>
                  <strong>{formatPrice(total)}</strong>
                </div>
              </div>

              {href ? (
                <a
                  className="btn btn-wa-solid btn-block"
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent("begin_whatsapp_checkout", {
                      department: dept,
                      shipping_fee: shippingFee,
                      value: total,
                      currency: "USD",
                    });
                    trackEvent("whatsapp_click", {
                      meta: { source: "cart", count, subtotal, shippingFee, total, department: dept },
                    });
                  }}
                >
                  <WhatsAppIcon width="18" height="18" /> Enviar pedido por WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  className="btn btn-wa-solid btn-block"
                  disabled={valid.length === 0}
                  onClick={() => {
                    if (!dept) {
                      setDeptError(true);
                      deptRef.current?.focus();
                    } else if (!address.trim()) {
                      setAddressError(true);
                      addressRef.current?.focus();
                    }
                  }}
                >
                  <WhatsAppIcon width="18" height="18" /> Enviar pedido por WhatsApp
                </button>
              )}

              <button type="button" className="line__remove" onClick={clear}>
                Vaciar carrito
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
