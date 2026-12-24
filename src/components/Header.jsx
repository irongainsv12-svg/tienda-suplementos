import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { MapPin } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import { CartIcon, CloseIcon, MenuIcon, SearchIcon } from "./Icons";
import SearchModal from "./SearchModal";

export function AnnouncementBar() {
  const { settings } = useStore();
  if (!settings.announcement_text) return null;
  return (
    <div className="announcement" role="note">
      {settings.announcement_text}
    </div>
  );
}

export default function Header() {
  const { count, openCart } = useCart();
  const { sections, userDepartment, openLocationModal } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const headerRef = useRef(null);
  const navRef = useRef(null);
  const { pathname } = useLocation();

  const navSections = (Array.isArray(sections) ? sections : [])
    .filter((s) => s && s.is_active !== false && s.show_in_nav !== false)
    .sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0));

  useEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [pathname]);

  // El menú móvil se posiciona justo debajo del header (con o sin barra de anuncios visible).
  useEffect(() => {
    if (!menu || !headerRef.current || !navRef.current) return undefined;
    const place = () => {
      navRef.current.style.top = `${Math.max(headerRef.current.getBoundingClientRect().bottom, 0)}px`;
    };
    place();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menu]);

  const linkClass = ({ isActive }) => (isActive ? "active" : undefined);

  return (
    <>
      <header className="header" ref={headerRef}>
        <div className="container header__inner">
          <button
            type="button"
            className="icon-btn menu-toggle"
            aria-label={menu ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          >
            {menu ? <CloseIcon /> : <MenuIcon />}
          </button>
          <Link to="/" className="logo" aria-label="IronGain SV, inicio">
            <img src="/img/logo.jpeg" alt="IronGain SV" className="logo__img" />
          </Link>
          <nav className={`nav ${menu ? "open" : ""}`} ref={navRef} aria-label="Principal">
            <NavLink to="/" end className={linkClass}>
              Inicio
            </NavLink>
            {navSections.map((sec) => (
              <NavLink key={sec.id || sec.slug} to={`/catalogo/${sec.slug}`} className={linkClass}>
                {sec.name}
              </NavLink>
            ))}
            <NavLink to="/gimnasio" className={linkClass}>
              Nuestro Gimnasio
            </NavLink>
          </nav>
          <div className="header__actions">
            <button
              type="button"
              className="loc-pill"
              onClick={openLocationModal}
              aria-label={userDepartment ? `Ubicación de entrega: ${userDepartment}. Cambiar` : "Elegir ubicación de entrega"}
              title="Cambiar departamento de entrega"
            >
              <MapPin size={14} aria-hidden="true" />
              <span>{userDepartment || "Ubicación"}</span>
            </button>
            <button type="button" className="icon-btn" aria-label="Buscar productos" onClick={() => setSearch(true)}>
              <SearchIcon />
            </button>
            <button type="button" className="icon-btn" aria-label={`Abrir carrito, ${count} artículos`} onClick={openCart}>
              <CartIcon />
              {count > 0 && <span className="cart-count">{count}</span>}
            </button>
          </div>
        </div>
      </header>
      <SearchModal open={search} onClose={() => setSearch(false)} />
    </>
  );
}
