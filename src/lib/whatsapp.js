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
export function cartMessage({ lines, subtotal, shippingFee = 0, total, department, address, note }) {
  const out = ["Hola IronGain SV, quiero cotizar/confirmar este pedido:", ""];
  lines.forEach((l, i) => {
    const variant = l.variant ? ` (${cleanText(l.variant, 80)})` : "";
    out.push(`${i + 1}. ${cleanText(l.product.name, 120)}${variant}`);
    out.push(`   ${l.qty} x ${formatPrice(l.price)} = ${formatPrice(l.price * l.qty)}`);
  });

  const dept = cleanText(department, 80);
  const addr = cleanMultiline(address, 300);
  const fee = Math.max(0, Number(shippingFee) || 0);
  const finalTotal = Number.isFinite(total) ? total : subtotal + fee;

  out.push("", `Subtotal: ${formatPrice(subtotal)}`);
  if (dept) out.push(`Departamento: ${dept}`);
  if (addr) out.push(`Dirección completa: ${addr}`);
  out.push(`Costo de envío: ${fee > 0 ? formatPrice(fee) : "Gratis"}`);
  out.push(`Total del pedido: ${formatPrice(finalTotal)}`);

  const n = cleanMultiline(note, 300);
  if (n) out.push(`Nota: ${n}`);
  out.push("", "Quedo atento para confirmar disponibilidad y si aplica algún descuento por volumen.");
  return out.join("\n");
}
