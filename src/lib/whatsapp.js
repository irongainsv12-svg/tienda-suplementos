import { cleanText, cleanMultiline } from "./sanitize";
import { formatPrice } from "./format";

export const DEFAULT_WA = "50376505440";

export function normalizeWaNumber(value) {
  const d = String(value ?? "").replace(/\D/g, "");
  if (d.length === 8) return "503" + d;
  if (d.length >= 10 && d.length <= 15) return d;
  return DEFAULT_WA;
}

export function waLink(number, text) {
  const n = normalizeWaNumber(number);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function waLinkPlain(number) {
  return `https://wa.me/${normalizeWaNumber(number)}`;
}

// Pedido de un solo producto (tarjeta o detalle)
export function productMessage({ product, variant, qty = 1, price }) {
  const lines = ["Hola IronGain SV, quiero pedir este producto:", ""];
  lines.push(`Producto: ${cleanText(product.name, 120)}`);
  if (product.brand) lines.push(`Marca: ${cleanText(product.brand, 60)}`);
  if (variant) lines.push(`Variante: ${cleanText(variant, 80)}`);
  lines.push(`Cantidad: ${qty}`);
  lines.push(`Precio: ${formatPrice(price)}`);
  if (qty > 1) lines.push(`Total: ${formatPrice(price * qty)}`);
  lines.push("", "Quedo atento a la disponibilidad. Gracias.");
  return lines.join("\n");
}

// Pedido completo del carrito. Los campos de texto se sanitizan antes de entrar al enlace.
export function cartMessage({ lines, subtotal, shippingFee = 0, total, department, address, coords, note }) {
  const out = ["Hola IronGain SV, quiero hacer este pedido:", ""];
  lines.forEach((l, i) => {
    const variant = l.variant ? ` (${cleanText(l.variant, 80)})` : "";
    out.push(`${i + 1}. ${cleanText(l.product.name, 120)}${variant}`);
    out.push(`   ${l.qty} x ${formatPrice(l.price)} = ${formatPrice(l.price * l.qty)}`);
  });

  const dept = cleanText(department, 80);
  const finalTotal = Number.isFinite(total) ? total : subtotal + (Number(shippingFee) || 0);

  out.push("", `Subtotal: ${formatPrice(subtotal)}`);
  if (dept) {
    out.push(`Departamento: ${dept}`);
    if (dept === "Santa Ana") {
      out.push("Envío (Santa Ana): $0.00 (Retiro o entrega local)");
    } else if (shippingFee > 0) {
      out.push(`Envío fuera de Santa Ana: ${formatPrice(shippingFee)}`);
    } else {
      out.push("Envío: Por confirmar según destino");
    }
  }
  out.push(`Total estimado: ${formatPrice(finalTotal)}`);

  const addr = cleanText(address, 200);
  if (addr) out.push(`Dirección / referencia: ${addr}`);

  if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
    out.push(`Ubicación Maps: https://maps.google.com/?q=${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}`);
  }

  const n = cleanMultiline(note, 300);
  if (n) out.push(`Nota: ${n}`);
  out.push("", "Gracias, quedo atento para confirmar disponibilidad y envío.");
  return out.join("\n");
}
