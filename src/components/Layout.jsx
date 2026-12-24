import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header, { AnnouncementBar } from "./Header";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import LocationModal from "./LocationModal";
import { ConnectionErrorPanel } from "./ErrorBoundary";
import { useCart } from "../context/CartContext";
import { useStore } from "../context/StoreContext";
import { isSupabaseConfigured } from "../lib/supabase";
import { initGA4, trackEvent } from "../lib/analytics";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    trackEvent("page_view", { path: pathname });
  }, [pathname]);
  return null;
}

function Ga4Loader() {
  const { settings } = useStore();
  useEffect(() => {
    const id = settings?.ga4_id || import.meta.env.VITE_GA_MEASUREMENT_ID;
    if (id) initGA4(id);
  }, [settings?.ga4_id]);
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
  const { usingFallback, connectionError, reload, settings } = useStore();
  const [offline, setOffline] = useState(() => (typeof navigator !== "undefined" ? !navigator.onLine : false));

  useEffect(() => {
    const onOff = () => setOffline(true);
    const onOn = () => {
      setOffline(false);
      reload();
    };
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOn);
    return () => {
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOn);
    };
  }, [reload]);

  return (
    <>
      <ScrollToTop />
      <Ga4Loader />
      <AnnouncementBar />
      {usingFallback && !isSupabaseConfigured && (
        <div className="demo-note">Modo demostración: catálogo de ejemplo. Conecta Supabase para usar tus productos reales.</div>
      )}
      <Header />
      {(offline || connectionError) && (
        <ConnectionErrorPanel
          title={offline ? "Sin conexión a internet" : "No pudimos actualizar el catálogo"}
          message="Mostramos el catálogo de respaldo mientras se restablece la conexión. También puedes escribirnos directo por WhatsApp."
          whatsappNumber={settings?.whatsapp_number}
          onRetry={reload}
        />
      )}
      <main id="contenido">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <LocationModal />
      <Toast />
    </>
  );
}
