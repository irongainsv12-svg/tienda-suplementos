import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import ProductCard from "../components/ProductCard";
import { usePageMeta } from "../components/usePageMeta";
import { isInStock, displayPrice } from "../lib/products";
import { slugToText } from "../lib/format";

const FALLBACK_COPY = {
  suplementos: {
    title: "Suplementos",
    desc: "Proteínas, creatina, pre-entrenos, aminoácidos y vitaminas. Envíos a todo El Salvador.",
  },
  maquinaria: {
    title: "Maquinaria",
    desc: "Máquinas y equipo para gimnasio comercial y de casa. Cotiza envío e instalación por WhatsApp.",
  },
};

const SORTS = {
  destacados: "Destacados",
  "precio-asc": "Menor a mayor precio",
  "precio-desc": "Mayor a menor precio",
};

export default function Catalog({ fallbackSlug = "" }) {
  const { slug: routeSlug } = useParams();
  const activeSlug = routeSlug || fallbackSlug || "suplementos";

  const { products, sections, loading, userDepartment } = useStore();
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);

  const section = sections.find((s) => s.slug === activeSlug);
  const fallback = FALLBACK_COPY[activeSlug];
  const copy = section
    ? { title: section.name, desc: section.description || "Catálogo disponible en IronGain SV." }
    : fallback || { title: slugToText(activeSlug), desc: "Explora los productos disponibles en esta sección." };

  usePageMeta(copy.title, copy.desc);

  const category = params.get("categoria") || "";
  const brands = params.getAll("marca");
  const onlyStock = params.get("stock") === "1";
  const sort = SORTS[params.get("orden")] ? params.get("orden") : "destacados";

  const pool = useMemo(() => {
    return products.filter((p) => {
      if (p.section_slug) return p.section_slug === activeSlug;
      if (activeSlug === "suplementos") return p.type === "supplement";
      if (activeSlug === "maquinaria") return p.type === "machine";
      return false;
    });
  }, [products, activeSlug]);

  const categories = useMemo(() => {
    const m = new Map();
    pool.forEach((p) => m.set(p.category, (m.get(p.category) || 0) + 1));
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [pool]);

  const brandList = useMemo(() => {
    const base = category ? pool.filter((p) => p.category === category) : pool;
    return [...new Set(base.map((p) => p.brand))].sort((a, b) => a.localeCompare(b, "es"));
  }, [pool, category]);

  const filtered = useMemo(() => {
    let list = pool.filter(
      (p) => (!category || p.category === category) && (!brands.length || brands.includes(p.brand)) && (!onlyStock || isInStock(p))
    );
    const soldOutLast = (a, b) => Number(isInStock(b)) - Number(isInStock(a));
    if (sort === "precio-asc") list = [...list].sort((a, b) => soldOutLast(a, b) || displayPrice(a, userDepartment) - displayPrice(b, userDepartment));
    else if (sort === "precio-desc") list = [...list].sort((a, b) => soldOutLast(a, b) || displayPrice(b, userDepartment) - displayPrice(a, userDepartment));
    else
      list = [...list].sort(
        (a, b) =>
          Number(isInStock(b)) - Number(isInStock(a)) ||
          Number(b.is_featured) - Number(a.is_featured) ||
          String(b.created_at).localeCompare(String(a.created_at))
      );
    return list;
  }, [pool, category, brands, onlyStock, sort, userDepartment]);

  const update = (mutate) => {
    const next = new URLSearchParams(params);
    mutate(next);
    setParams(next, { replace: true });
  };
  const setCategory = (c) =>
    update((n) => {
      c ? n.set("categoria", c) : n.delete("categoria");
      n.delete("marca");
    });
  const toggleBrand = (b) =>
    update((n) => {
      const cur = n.getAll("marca");
      n.delete("marca");
      (cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b]).forEach((x) => n.append("marca", x));
    });
  const activeCount = (category ? 1 : 0) + brands.length + (onlyStock ? 1 : 0);

  return (
    <>
      <div className="page-head">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">Inicio</Link> / {copy.title}
          </div>
          <h1 style={{ textTransform: "uppercase" }}>{category || copy.title}</h1>
          <p>{copy.desc}</p>
        </div>
      </div>

      <div className="container catalog">
        <div className="filters-bar">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
            {showFilters ? "Ocultar filtros" : "Filtros"}
            {activeCount ? ` (${activeCount})` : ""}
          </button>
        </div>
        <aside className={`filters ${showFilters ? "open" : ""}`} aria-label="Filtros">
          <div className="filter-group">
            <h3>Categoría</h3>
            <button type="button" className={`filter-opt ${!category ? "on" : ""}`} onClick={() => setCategory("")}>
              Todas <small>{pool.length}</small>
            </button>
            {categories.map(([c, n]) => (
              <button key={c} type="button" className={`filter-opt ${category === c ? "on" : ""}`} onClick={() => setCategory(c)}>
                {c} <small>{n}</small>
              </button>
            ))}
          </div>
          {brandList.length > 0 && (
            <div className="filter-group">
              <h3>Marca</h3>
              <div style={{ display: "grid", gap: 10 }}>
                {brandList.map((b) => (
                  <label className="check" key={b}>
                    <input type="checkbox" checked={brands.includes(b)} onChange={() => toggleBrand(b)} />
                    {b}
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="filter-group">
            <h3>Disponibilidad</h3>
            <label className="check">
              <input
                type="checkbox"
                checked={onlyStock}
                onChange={(e) => update((n) => (e.target.checked ? n.set("stock", "1") : n.delete("stock")))}
              />
              Solo en stock
            </label>
          </div>
          {activeCount > 0 && (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setParams({}, { replace: true })}>
              Limpiar filtros ({activeCount})
            </button>
          )}
        </aside>

        <section aria-label="Productos">
          <div className="toolbar">
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <span className="toolbar__count">{filtered.length} productos</span>
            </div>
            <label className="sr-only" htmlFor="orden">
              Ordenar por
            </label>
            <select
              id="orden"
              className="select"
              value={sort}
              onChange={(e) => update((n) => (e.target.value === "destacados" ? n.delete("orden") : n.set("orden", e.target.value)))}
            >
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="product-grid">
              {Array.from({ length: 6 }).map((_, i) => (
                <div className="skeleton" key={i} />
              ))}
            </div>
          ) : pool.length === 0 ? (
            <div className="empty">
              <h3>Sección sin productos aún</h3>
              <p>Muy pronto agregaremos productos en {copy.title}. Puedes volver al inicio o consultar por WhatsApp.</p>
              <Link to="/" className="btn btn-primary btn-sm" style={{ marginTop: 16 }}>
                Volver al inicio
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty">
              <h3>Sin resultados</h3>
              <p>Ningún producto coincide con los filtros elegidos.</p>
              <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 16 }} onClick={() => setParams({}, { replace: true })}>
                Limpiar filtros
              </button>
            </div>
          ) : (
            <div className="product-grid">
              {filtered.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
