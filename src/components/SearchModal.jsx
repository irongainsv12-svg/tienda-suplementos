import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { formatPrice } from "../lib/format";
import { isInStock, minPrice, productImage } from "../lib/products";
import { CloseIcon, SearchIcon } from "./Icons";
import { useOverlay } from "./useOverlay";

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function SearchModal({ open, onClose }) {
  const { products, userDepartment } = useStore();
  const [q, setQ] = useState("");
  const inputRef = useRef(null);
  useOverlay(open, onClose);

  useEffect(() => {
    if (open) {
      setQ("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const results = useMemo(() => {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return products
      .filter((p) => {
        const hay = norm(`${p.brand} ${p.name} ${p.category}`);
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 8);
  }, [q, products]);

  if (!open) return null;
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="search" role="dialog" aria-modal="true" aria-label="Buscar productos">
        <div className="search__bar">
          <SearchIcon />
          <input
            ref={inputRef}
            type="search"
            value={q}
            maxLength={60}
            placeholder="Buscar por nombre o marca"
            aria-label="Buscar por nombre o marca"
            onChange={(e) => setQ(e.target.value)}
          />
          <button type="button" className="icon-btn" aria-label="Cerrar búsqueda" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <div className="search__results" aria-live="polite">
          {!q.trim() && <p className="search__hint">Escribe el nombre del producto o la marca. Ejemplo: Nutrex, creatina, Matrix.</p>}
          {q.trim() && results.length === 0 && <p className="search__hint">Sin resultados para "{q.trim()}". Prueba con otra palabra o escríbenos por WhatsApp.</p>}
          {results.map((p) => (
            <Link key={p.id} to={`/producto/${p.slug}`} className="search__item" onClick={onClose}>
              <img src={productImage(p)} alt="" />
              <div>
                <span className="card__brand">{p.brand}</span>
                <div className="line__name">{p.name}</div>
                <span className={`stock ${isInStock(p) ? "stock--in" : "stock--out"}`}>
                  {isInStock(p) ? "En stock" : "Agotado"}
                </span>
              </div>
              <strong className="line__price">{formatPrice(minPrice(p, userDepartment))}</strong>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
