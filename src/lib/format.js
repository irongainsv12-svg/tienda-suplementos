const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatPrice = (n) => usd.format(Number(n) || 0);

export function displayPhone(digits) {
  const d = String(digits ?? "").replace(/\D/g, "");
  const local = d.startsWith("503") && d.length === 11 ? d.slice(3) : d;
  return local.length === 8 ? local.slice(0, 4) + "-" + local.slice(4) : local;
}

export const slugToText = (s) => String(s || "").replace(/-/g, " ");
