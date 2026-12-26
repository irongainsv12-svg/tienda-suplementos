import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import { formatPrice } from "../lib/format";
import {
  getVariants,
  findVariant,
  variantPrice,
  variantStock,
  isInStock,
  isOnSale,
  firstAvailableVariant,
  productImage,
} from "../lib/products";
import { productMessage, waLink } from "../lib/whatsapp";
import { trackEvent } from "../lib/analytics";

export default function ProductCard({ product }) {
  const { add, openCart } = useCart();
  const { settings, userDepartment } = useStore();
  const variants = getVariants(product);
  const [variantName, setVariantName] = useState(() => firstAvailableVariant(product)?.name || "");

  const variant = variantName ? findVariant(product, variantName) : null;
  const price = variantPrice(product, variant, userDepartment);
  const stock = variantStock(product, variant);
  const available = variants.length ? stock > 0 : isInStock(product);
  const soldOutAll = !isInStock(product);
  const sale = isOnSale(product, price, userDepartment) && available;

  const waHref = waLink(
    settings.whatsapp_number,
    productMessage({ product, variant: variantName, qty: 1, price })
  );

  const onAdd = () => {
    if (add(product, variantName, 1)) openCart();
  };

  return (
    <article className="card">
      <Link to={`/producto/${product.slug}`} className={`card__media ${soldOutAll ? "card__media--soldout" : ""}`} aria-label={product.name}>
        <img src={productImage(product)} alt={`${product.brand} ${product.name}`} loading="lazy" />
        {soldOutAll ? (
          <span className="tag tag--out">Agotado</span>
        ) : sale ? (
          <span className="tag tag--sale">Oferta</span>
        ) : null}
      </Link>
      <div className="card__body">
        <span className="card__brand">{product.brand}</span>
        <Link to={`/producto/${product.slug}`} className="card__name">
          {product.name}
        </Link>
        {variants.length > 1 ? (
          <select
            className="card__variants"
            aria-label={`Variante de ${product.name}`}
            value={variantName}
            onChange={(e) => setVariantName(e.target.value)}
          >
            {variants.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name}
                {variantStock(product, v) <= 0 ? " (agotado)" : ""}
              </option>
            ))}
          </select>
        ) : (
          <span className="card__variant">{variants[0]?.name || product.category}</span>
        )}
        <div className="price">
          <span className="price__now">{formatPrice(price)}</span>
          {sale && <span className="price__old">{formatPrice(product.compare_at_price)}</span>}
        </div>
        <div className="card__actions">
          <button type="button" className="btn btn-primary" onClick={onAdd} disabled={!available}>
            {available ? "Agregar al carrito" : "Agotado"}
          </button>
          <a
            className="btn btn-wa"
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent("whatsapp_click", { product, meta: { source: "card", variant: variantName || null } })}
          >
            Pedir por WhatsApp
          </a>
        </div>
      </div>
    </article>
  );
}
