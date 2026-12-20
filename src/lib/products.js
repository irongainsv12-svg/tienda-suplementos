// Helpers para precio, variantes y disponibilidad de un producto.

export function getVariants(product) {
  const v = Array.isArray(product?.variants) ? product.variants : [];
  return v.filter((x) => x && typeof x.name === "string" && x.name.trim());
}

export function variantStock(product, variant) {
  if (variant && variant.stock !== undefined && variant.stock !== null && variant.stock !== "") {
    return Number(variant.stock) || 0;
  }
  return Number(product.stock) || 0;
}

export function variantPrice(product, variant) {
  const p = variant && variant.price !== undefined && variant.price !== null && variant.price !== "" ? Number(variant.price) : null;
  return p !== null && Number.isFinite(p) && p >= 0 ? p : Number(product.price) || 0;
}

export function findVariant(product, name) {
  return getVariants(product).find((v) => v.name === name) || null;
}

// Disponible si el producto (o alguna de sus variantes) tiene existencias.
export function isInStock(product) {
  const vs = getVariants(product);
  if (!vs.length) return (Number(product.stock) || 0) > 0;
  return vs.some((v) => variantStock(product, v) > 0);
}

export function firstAvailableVariant(product) {
  const vs = getVariants(product);
  return vs.find((v) => variantStock(product, v) > 0) || vs[0] || null;
}

export function minPrice(product) {
  const vs = getVariants(product);
  if (!vs.length) return Number(product.price) || 0;
  return Math.min(...vs.map((v) => variantPrice(product, v)));
}

// Precio que se muestra por defecto en la tarjeta (primera variante disponible).
export function displayPrice(product) {
  return variantPrice(product, firstAvailableVariant(product));
}

export function hasPriceRange(product) {
  const vs = getVariants(product);
  if (vs.length < 2) return false;
  const prices = vs.map((v) => variantPrice(product, v));
  return Math.min(...prices) !== Math.max(...prices);
}

// El precio tachado solo aplica al precio base del producto (no a variantes con otro precio).
export function isOnSale(product, price = Number(product.price)) {
  const c = Number(product.compare_at_price);
  return Number.isFinite(c) && c > Number(product.price) && Number(price) === Number(product.price);
}

export function productImage(product, i = 0) {
  return product?.images?.[i] || product?.images?.[0] || "/img/tub-black.jpg";
}

export function parseBullets(text) {
  const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const intro = [];
  const bullets = [];
  lines.forEach((l) => {
    if (/^[-•*]\s+/.test(l)) bullets.push(l.replace(/^[-•*]\s+/, ""));
    else intro.push(l);
  });
  return { intro, bullets };
}
