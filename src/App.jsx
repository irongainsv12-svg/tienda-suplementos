import { lazy, Suspense } from "react";
import { Link, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import ProductDetail from "./pages/ProductDetail";
import Gym from "./pages/Gym";
import { usePageMeta } from "./components/usePageMeta";

const AdminPage = lazy(() => import("./admin/AdminPage"));

function NotFound() {
  usePageMeta("Página no encontrada");
  return (
    <div className="container" style={{ padding: "96px 24px" }}>
      <div className="empty">
        <h1 style={{ fontSize: 40, color: "var(--text)", marginBottom: 8 }}>404</h1>
        <p>La página que buscas no existe.</p>
        <Link to="/" className="btn btn-primary" style={{ marginTop: 20 }}>
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<div className="login muted">Cargando...</div>}>
            <AdminPage />
          </Suspense>
        }
      />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="suplementos" element={<Catalog type="supplement" />} />
        <Route path="maquinaria" element={<Catalog type="machine" />} />
        <Route path="producto/:slug" element={<ProductDetail />} />
        <Route path="gimnasio" element={<Gym />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
