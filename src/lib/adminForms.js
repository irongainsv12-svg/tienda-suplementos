import { cleanText, cleanMultiline, toNumber, toInt, slugify, SLUG_RE, safeUrl } from "./sanitize";

export const PRODUCT_TYPES = { supplement: "Suplemento", machine: "Máquina / equipo" };

export const ALLOWED_IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// "Nombre | precio | stock" por línea (precio y stock opcionales)
export function parseVariants(text) {
  const out = [];
  const errors = [];
  String(text || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line, i) => {
      const [rawName, rawPrice, rawStock] = line.split("|").map((x) => x.trim());
      const name = cleanText(rawName, 80);
      if (!name) {
        errors.push(`Variante ${i + 1}: falta el nombre.`);
        return;
      }
      const v = { name };
      if (rawPrice) {
        const p = toNumber(rawPrice, { min: 0, max: 1_000_000 });
        if (p === null) errors.push(`Variante "${name}": precio inválido.`);
        else v.price = p;
      }
      if (rawStock) {
        const s = toInt(rawStock, { min: 0, max: 100000 });
        if (s === null) errors.push(`Variante "${name}": stock inválido.`);
        else v.stock = s;
      }
      out.push(v);
    });
  const names = out.map((v) => v.name.toLowerCase());
  if (new Set(names).size !== names.length) errors.push("Hay variantes con el mismo nombre.");
  if (out.length > 30) errors.push("Máximo 30 variantes.");
  return { value: out, errors };
}

export function variantsToText(variants) {
  return (Array.isArray(variants) ? variants : [])
    .map((v) => [v.name, v.price ?? "", v.stock ?? ""].join(" | ").replace(/( \| )+$/, ""))
    .join("\n");
}

// "Clave: Valor" por línea
export function parseSpecs(text) {
  const out = {};
  const errors = [];
  String(text || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line) => {
      const idx = line.indexOf(":");
      if (idx < 1) {
        errors.push(`Especificación inválida: "${line.slice(0, 30)}". Usa el formato Clave: Valor.`);
        return;
      }
      const k = cleanText(line.slice(0, idx), 60);
      const v = cleanText(line.slice(idx + 1), 200);
      if (k && v) out[k] = v;
    });
  if (Object.keys(out).length > 30) errors.push("Máximo 30 especificaciones.");
  return { value: out, errors };
}

export function specsToText(specs) {
  return Object.entries(specs && typeof specs === "object" ? specs : {})
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

export function specsToRows(specs) {
  return Object.entries(specs && typeof specs === "object" ? specs : {}).map(([key, value]) => ({
    key: String(key),
    value: String(value ?? ""),
  }));
}

export function emptyProductForm() {
  return {
    id: null,
    name: "",
    brand: "",
    type: "supplement",
    section_slug: "",
    category: "",
    slug: "",
    price: "",
    price_outside: "",
    compare_at_price: "",
    shipping_fee_outside: "",
    stock: "0",
    is_featured: false,
    is_active: true,
    description: "",
    specsRows: [],
    variantsText: "",
    images: [],
  };
}

export function productToForm(p) {
  return {
    id: p.id,
    name: p.name || "",
    brand: p.brand || "",
    type: p.type || "supplement",
    section_slug: p.section_slug || (p.type === "machine" ? "maquinaria" : "suplementos"),
    category: p.category || "",
    slug: p.slug || "",
    price: String(p.price ?? ""),
    price_outside: p.price_outside == null ? "" : String(p.price_outside),
    compare_at_price: p.compare_at_price == null ? "" : String(p.compare_at_price),
    shipping_fee_outside: p.shipping_fee_outside == null ? "" : String(p.shipping_fee_outside),
    stock: String(p.stock ?? 0),
    is_featured: !!p.is_featured,
    is_active: p.is_active !== false,
    description: p.description || "",
    specsRows: specsToRows(p.specs),
    variantsText: variantsToText(p.variants),
    images: Array.isArray(p.images) ? p.images : [],
  };
}

// Valida y sanitiza el formulario. Devuelve { errors, payload }.
export function validateProductForm(f) {
  const errors = [];
  const name = cleanText(f.name, 120);
  const brand = cleanText(f.brand, 60);
  const category = cleanText(f.category, 60);
  if (!name) errors.push("El nombre es obligatorio.");
  if (!brand) errors.push("La marca es obligatoria.");
  if (!category) errors.push("La categoría es obligatoria.");

  const section_slug = slugify(f.section_slug || "").slice(0, 60) || null;
  const resolvedType = section_slug === "maquinaria" ? "machine" : PRODUCT_TYPES[f.type] ? f.type : "supplement";

  const slug = slugify(f.slug || name);
  if (!slug || !SLUG_RE.test(slug)) errors.push("El slug no es válido.");

  const price = toNumber(f.price, { min: 0, max: 1_000_000 });
  if (price === null || String(f.price).trim() === "") errors.push("Precio Santa Ana inválido.");
  let price_outside = null;
  if (String(f.price_outside ?? "").trim() !== "") {
    price_outside = toNumber(f.price_outside, { min: 0, max: 1_000_000 });
    if (price_outside === null) errors.push("Precio Departamental inválido.");
  }
  let compare = null;
  if (String(f.compare_at_price).trim() !== "") {
    compare = toNumber(f.compare_at_price, { min: 0, max: 1_000_000 });
    if (compare === null) errors.push("Precio anterior inválido.");
    else if (price !== null && compare <= price) errors.push("El precio anterior debe ser mayor al precio actual (o déjalo vacío).");
  }
  let shipping_fee_outside = null;
  if (String(f.shipping_fee_outside ?? "").trim() !== "") {
    shipping_fee_outside = toNumber(f.shipping_fee_outside, { min: 0, max: 100000 });
    if (shipping_fee_outside === null) errors.push("El costo de envío fuera de Santa Ana es inválido.");
  }
  const stock = toInt(f.stock, { min: 0, max: 100000 });
  if (stock === null) errors.push("Stock inválido.");

  const variants = parseVariants(f.variantsText);
  errors.push(...variants.errors);

  const specsObj = {};
  (Array.isArray(f.specsRows) ? f.specsRows : []).forEach((row) => {
    const k = cleanText(row?.key, 60);
    const v = cleanText(row?.value, 200);
    if (k && v) specsObj[k] = v;
  });

  const images = (f.images || []).map(safeUrl).filter(Boolean).slice(0, 10);

  return {
    errors,
    payload: {
      name,
      brand,
      type: resolvedType,
      section_slug,
      category,
      slug,
      price: price ?? 0,
      price_outside,
      compare_at_price: compare,
      shipping_fee_outside,
      stock: stock ?? 0,
      is_featured: !!f.is_featured,
      is_active: !!f.is_active,
      description: cleanMultiline(f.description, 4000),
      specs: specsObj,
      variants: variants.value,
      images,
    },
  };
}
