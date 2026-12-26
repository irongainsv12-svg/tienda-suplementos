import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useStore } from "./StoreContext";
import { findVariant, variantPrice, variantStock, productImage } from "../lib/products";
import { cleanText, cleanMultiline } from "../lib/sanitize";
import { trackEvent } from "../lib/analytics";

const CartContext = createContext(null);
const KEY = "irongain_cart_v1";
const META_KEY = "irongain_cart_meta_v1";
const MAX_QTY = 99;

const keyOf = (productId, variant) => `${productId}::${variant || ""}`;

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function CartProvider({ children }) {
  const { products, userDepartment } = useStore();
  // Guardamos solo referencias (id, variante, cantidad): precios y stock se leen siempre del catálogo vigente.
  const [items, setItems] = useState(() => {
    const saved = readJSON(KEY, []);
    return Array.isArray(saved)
      ? saved
          .filter((i) => i && typeof i.productId === "string" && Number.isInteger(i.qty) && i.qty > 0)
          .map((i) => ({ productId: i.productId, variant: i.variant ? String(i.variant) : "", qty: Math.min(i.qty, MAX_QTY) }))
      : [];
  });
  const [meta, setMeta] = useState(() => {
    const m = readJSON(META_KEY, {});
    const validCoords =
      m.coords && typeof m.coords.lat === "number" && typeof m.coords.lng === "number"
        ? { lat: m.coords.lat, lng: m.coords.lng }
        : null;
    return {
      department: cleanText(m.department ?? m.city ?? userDepartment ?? "", 80),
      address: cleanMultiline(m.address ?? "", 300),
      coords: validCoords,
      note: cleanMultiline(m.note, 300),
    };
  });

  useEffect(() => {
    if (userDepartment) {
      setMeta((m) => (m.department === userDepartment ? m : { ...m, department: userDepartment }));
    }
  }, [userDepartment]);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* almacenamiento lleno o bloqueado */
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
      /* noop */
    }
  }, [meta]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const activeDept = meta.department || userDepartment || "";

  const lines = useMemo(() => {
    const out = [];
    items.forEach((it) => {
      const product = products.find((p) => p.id === it.productId);
      if (!product) return;
      const variantObj = it.variant ? findVariant(product, it.variant) : null;
      if (it.variant && !variantObj) return;
      const stock = variantStock(product, variantObj);
      out.push({
        key: keyOf(it.productId, it.variant),
        product,
        variant: it.variant,
        qty: it.qty,
        price: variantPrice(product, variantObj, activeDept),
        stock,
        image: productImage(product),
        unavailable: stock <= 0,
      });
    });
    return out;
  }, [items, products, activeDept]);

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => (l.unavailable ? s : s + l.price * l.qty), 0);

  const add = useCallback((product, variantName = "", qty = 1) => {
    const variantObj = variantName ? findVariant(product, variantName) : null;
    const stock = variantStock(product, variantObj);
    if (stock <= 0) return false;
    const k = keyOf(product.id, variantName);
    setItems((prev) => {
      const existing = prev.find((i) => keyOf(i.productId, i.variant) === k);
      const nextQty = Math.min((existing?.qty || 0) + qty, stock, MAX_QTY);
      if (existing) return prev.map((i) => (keyOf(i.productId, i.variant) === k ? { ...i, qty: nextQty } : i));
      return [...prev, { productId: product.id, variant: variantName, qty: Math.min(qty, stock, MAX_QTY) }];
    });
    setToast({ text: `${product.name}${variantName ? " (" + variantName + ")" : ""} agregado al carrito` });
    trackEvent("add_to_cart", { product, meta: { variant: variantName || null, qty } });
    return true;
  }, []);

  const setQty = useCallback(
    (key, qty) => {
      setItems((prev) =>
        prev
          .map((i) => {
            if (keyOf(i.productId, i.variant) !== key) return i;
            const line = lines.find((l) => l.key === key);
            const max = Math.max(1, Math.min(line?.stock || MAX_QTY, MAX_QTY));
            return { ...i, qty: Math.max(1, Math.min(qty, max)) };
          })
      );
    },
    [lines]
  );

  const remove = useCallback((key) => setItems((prev) => prev.filter((i) => keyOf(i.productId, i.variant) !== key)), []);
  const clear = useCallback(() => setItems([]), []);

  const updateMeta = useCallback(
    (patch) =>
      setMeta((m) => ({
        department: patch.department !== undefined ? String(patch.department).slice(0, 80) : m.department,
        address: patch.address !== undefined ? String(patch.address).slice(0, 300) : m.address,
        coords: patch.coords !== undefined ? patch.coords : m.coords,
        note: patch.note !== undefined ? String(patch.note).slice(0, 300) : m.note,
      })),
    []
  );

  const value = useMemo(
    () => ({
      lines,
      count,
      subtotal,
      meta,
      updateMeta,
      add,
      setQty,
      remove,
      clear,
      open,
      openCart: () => {
        setOpen(true);
        trackEvent("open_cart", { item_count: count, subtotal });
      },
      closeCart: () => setOpen(false),
      toast,
      dismissToast: () => setToast(null),
    }),
    [lines, count, subtotal, meta, updateMeta, add, setQty, remove, clear, open, toast]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
