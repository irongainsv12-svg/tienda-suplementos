import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header, { AnnouncementBar } from "./Header";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import { isSupabaseConfigured } from "../lib/supabase";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Toast() {
  const { toast, dismissToast, openCart, open } = useCart();
  if (!toast || open) return null;
  return (
    <div className="toast" role="status">
      <span>{toast.text}</span>
      <button
        type="button"
        onClick={() => {
          dismissToast();
          openCart();
        }}
      >
        Ver carrito
      </button>
    </div>
  );
}

export default function Layout() {
  const { usingFallback } = useStore();
  return (
    <>
      <ScrollToTop />
      <AnnouncementBar />
      {usingFallback && !isSupabaseConfigured && (
        <div className="demo-note">Modo demostración: catálogo de ejemplo. Conecta Supabase para usar tus productos reales.</div>
      )}
      <Header />
      <main id="contenido">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <Toast />
    </>
  );
}
