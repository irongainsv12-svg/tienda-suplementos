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

export function effectiveBasePrice(product, department = "") {
  const base = Number(product?.price) || 0;
  if (!department || department === "Santa Ana") return base;
  const out = product?.price_outside;
  if (out !== null && out !== undefined && out !== "" && Number.isFinite(Number(out)) && Number(out) >= 0) {
    return Number(out);
  }
  return base;
}

export function variantPrice(product, variant, department = "") {
  const base = effectiveBasePrice(product, department);
  const p = variant && variant.price !== undefined && variant.price !== null && variant.price !== "" ? Number(variant.price) : null;
  if (p !== null && Number.isFinite(p) && p >= 0) {
    if (department && department !== "Santa Ana" && product?.price_outside != null && p === (Number(product?.price) || 0)) {
      return base;
    }
    return p;
  }
  return base;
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

export function minPrice(product, department = "") {
  const vs = getVariants(product);
  if (!vs.length) return effectiveBasePrice(product, department);
  return Math.min(...vs.map((v) => variantPrice(product, v, department)));
}

// Precio que se muestra por defecto en la tarjeta (primera variante disponible).
export function displayPrice(product, department = "") {
  return variantPrice(product, firstAvailableVariant(product), department);
}

export function hasPriceRange(product, department = "") {
  const vs = getVariants(product);
  if (vs.length < 2) return false;
  const prices = vs.map((v) => variantPrice(product, v, department));
  return Math.min(...prices) !== Math.max(...prices);
}

// El precio tachado solo aplica al precio base del producto (no a variantes con otro precio).
export function isOnSale(product, price, department = "") {
  const base = effectiveBasePrice(product, department);
  const actual = price === undefined ? base : Number(price);
  const c = Number(product.compare_at_price);
  return Number.isFinite(c) && c > base && actual === base;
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
