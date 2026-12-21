import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import ProductDetail from "./pages/ProductDetail";
import Gym from "./pages/Gym";
import NotFound from "./pages/NotFound";

const AdminPage = lazy(() => import("./admin/AdminPage"));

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
        <Route path="catalogo/:slug" element={<Catalog />} />
        <Route path="suplementos" element={<Catalog fallbackSlug="suplementos" />} />
        <Route path="maquinaria" element={<Catalog fallbackSlug="maquinaria" />} />
        <Route path="producto/:slug" element={<ProductDetail />} />
        <Route path="gimnasio" element={<Gym />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
