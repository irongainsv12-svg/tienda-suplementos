import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Legend,
} from "recharts";
import { Eye, Users, MessageCircle, AlertTriangle, RefreshCw, MapPin } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useStore } from "../context/StoreContext";
import { getLocalEvents } from "../lib/analytics";
import { getLocalVisitorLocations } from "../lib/locations";

const COLORS = {
  gold: "#C9A227",
  goldLight: "#DFB83E",
  green: "#25D366",
  muted: "#525252",
  grid: "#262626",
  text: "#A3A3A3",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#141414",
  border: "1px solid #C9A227",
  borderRadius: "2px",
  color: "#F5F5F5",
  fontSize: "12px",
};

function dayKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function shortDay(key) {
  const [, m, d] = key.split("-");
  return `${d}/${m}`;
}

export default function AnalyticsAdmin({ onGoProducts }) {
  const { products } = useStore();
  const [events, setEvents] = useState([]);
  const [locations, setLocations] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [evRes, prodRes, locRes] = await Promise.all([
      supabase.from("analytics_events").select("*").gte("created_at", since).order("created_at", { ascending: false }).limit(2000),
      supabase.from("products").select("id,name,brand,stock,is_active").order("stock", { ascending: true }),
      supabase.from("visitor_locations").select("department,source,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(2000),
    ]);

    if (evRes.error) {
      // Si todavía no se ha ejecutado analytics.sql, usamos los eventos locales de este navegador sin romper la vista
      setTableMissing(true);
      setEvents(getLocalEvents());
    } else {
      setTableMissing(false);
      setEvents(evRes.data || []);
    }

    if (!prodRes.error && prodRes.data) {
      setAllProducts(prodRes.data);
    } else {
      setAllProducts(products);
    }

    if (!locRes.error && locRes.data) {
      setLocations(locRes.data);
    } else {
      setLocations(getLocalVisitorLocations());
    }
    setLoading(false);
  }, [products]);

  useEffect(() => {
    load();
  }, [load]);

  const metrics = useMemo(() => {
    const pageViews = events.filter((e) => e.event_type === "page_view");
    const waClicks = events.filter((e) => e.event_type === "whatsapp_click");

    const sessionMap = new Map();
    pageViews.forEach((e) => {
      const prev = sessionMap.get(e.session_id) || false;
      sessionMap.set(e.session_id, prev || !!e.is_returning);
    });
    let returningUsers = 0;
    let newUsers = 0;
    sessionMap.forEach((isRet) => {
      if (isRet) returningUsers += 1;
      else newUsers += 1;
    });

    const lowStockProducts = allProducts.filter((p) => (Number(p.stock) || 0) < 3);

    // Top 5 productos (vistas + carrito)
    const prodStats = new Map();
    events.forEach((e) => {
      if (e.event_type !== "product_view" && e.event_type !== "add_to_cart") return;
      const key = e.product_name || e.product_id;
      if (!key) return;
      const cur = prodStats.get(key) || { name: key, vistas: 0, carrito: 0, total: 0 };
      if (e.event_type === "product_view") cur.vistas += 1;
      if (e.event_type === "add_to_cart") cur.carrito += 1;
      cur.total += 1;
      prodStats.set(key, cur);
    });
    const topProducts = [...prodStats.values()]
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map((p) => ({
        ...p,
        shortName: p.name.length > 18 ? `${p.name.slice(0, 17)}…` : p.name,
      }));

    // Dispositivos (Móvil vs Escritorio) por sesión única (o evento si no hay sesiones)
    const deviceBySession = new Map();
    events.forEach((e) => {
      if (!deviceBySession.has(e.session_id)) {
        deviceBySession.set(e.session_id, e.device_type === "mobile" ? "Móvil" : "Escritorio");
      }
    });
    let mobile = 0;
    let desktop = 0;
    deviceBySession.forEach((d) => {
      if (d === "Móvil") mobile += 1;
      else desktop += 1;
    });
    const devices = [
      { name: "Móvil", value: mobile },
      { name: "Escritorio", value: desktop },
    ].filter((d) => d.value > 0);

    // Actividad de los últimos 7 días
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(dayKey(d));
    }
    const dayBuckets = new Map(days.map((k) => [k, { fecha: shortDay(k), visitas: 0, whatsapp: 0, carrito: 0 }]));
    events.forEach((e) => {
      const k = dayKey(e.created_at);
      const b = dayBuckets.get(k);
      if (!b) return;
      if (e.event_type === "page_view") b.visitas += 1;
      else if (e.event_type === "whatsapp_click") b.whatsapp += 1;
      else if (e.event_type === "add_to_cart") b.carrito += 1;
    });

    return {
      totalViews: pageViews.length,
      newUsers,
      returningUsers,
      waClicks: waClicks.length,
      lowStockProducts,
      topProducts,
      devices,
      daily: [...dayBuckets.values()],
    };
  }, [events, allProducts]);

  return (
    <div className="analytics">
      <div className="admin-head">
        <div>
          <h2>Resumen / Analíticas</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            Actividad anónima de los últimos 30 días en la tienda pública.
          </p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={loading}>
          <RefreshCw size={14} className={loading ? "spin" : ""} /> Actualizar
        </button>
      </div>

      {tableMissing && (
        <div className="form-error" style={{ marginBottom: 20 }}>
          La tabla <code>analytics_events</code> aún no existe en Supabase. Ejecuta <code>supabase/analytics.sql</code> en el SQL Editor para guardar las visitas reales de todos tus clientes.
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-card__head">
            <span>Visitas totales</span>
            <Eye size={18} className="kpi-card__icon" />
          </div>
          <strong className="kpi-card__val">{loading ? "—" : metrics.totalViews}</strong>
          <small className="muted">Páginas vistas registradas</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-card__head">
            <span>Nuevos vs. recurrentes</span>
            <Users size={18} className="kpi-card__icon" />
          </div>
          <strong className="kpi-card__val">
            {loading ? "—" : `${metrics.newUsers} / ${metrics.returningUsers}`}
          </strong>
          <small className="muted">Sesiones anónimas únicas</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-card__head">
            <span>Clics a WhatsApp</span>
            <MessageCircle size={18} style={{ color: "var(--wa)" }} />
          </div>
          <strong className="kpi-card__val" style={{ color: "var(--wa)" }}>
            {loading ? "—" : metrics.waClicks}
          </strong>
          <small className="muted">Intenciones de pedido o consulta</small>
        </div>

        <div className="kpi-card">
          <div className="kpi-card__head">
            <span>Stock bajo (&lt; 3)</span>
            <AlertTriangle size={18} style={{ color: metrics.lowStockProducts.length ? "var(--bad)" : "var(--gold)" }} />
          </div>
          <strong className="kpi-card__val" style={{ color: metrics.lowStockProducts.length ? "var(--bad)" : "var(--text)" }}>
            {loading ? "—" : metrics.lowStockProducts.length}
          </strong>
          <small className="muted">Productos por reabastecer</small>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-card chart-card--wide">
          <div className="chart-card__head">
            <h3>Actividad de los últimos 7 días</h3>
            <span className="muted">Visitas, carrito y clics a WhatsApp</span>
          </div>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={270}>
              <AreaChart data={metrics.daily} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={COLORS.grid} strokeDasharray="3 3" />
                <XAxis dataKey="fecha" stroke={COLORS.text} fontSize={12} />
                <YAxis stroke={COLORS.text} fontSize={12} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="visitas" name="Visitas" stroke={COLORS.gold} fill="rgba(201, 162, 39, 0.18)" strokeWidth={2} />
                <Area type="monotone" dataKey="carrito" name="Carrito" stroke="#F5F5F5" fill="rgba(245, 245, 245, 0.08)" strokeWidth={2} />
                <Area type="monotone" dataKey="whatsapp" name="WhatsApp" stroke={COLORS.green} fill="rgba(37, 211, 102, 0.12)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card__head">
            <h3>Dispositivos</h3>
            <span className="muted">Móvil vs. Escritorio</span>
          </div>
          <div className="chart-box">
            {metrics.devices.length === 0 ? (
              <div className="chart-empty">Sin datos de dispositivos aún.</div>
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                <PieChart>
                  <Pie data={metrics.devices} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={3}>
                    {metrics.devices.map((entry, idx) => (
                      <Cell key={entry.name} fill={idx === 0 ? COLORS.gold : COLORS.muted} stroke="#0A0A0A" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="chart-card chart-card--wide">
          <div className="chart-card__head">
            <h3>Top 5 productos</h3>
            <span className="muted">Más vistos y más agregados al carrito</span>
          </div>
          <div className="chart-box">
            {metrics.topProducts.length === 0 ? (
              <div className="chart-empty">Cuando los clientes visiten productos o los agreguen al carrito aparecerán aquí.</div>
            ) : (
              <ResponsiveContainer width="100%" height={270}>
                <BarChart data={metrics.topProducts} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={COLORS.grid} strokeDasharray="3 3" />
                  <XAxis dataKey="shortName" stroke={COLORS.text} fontSize={11} />
                  <YAxis stroke={COLORS.text} fontSize={12} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="vistas" name="Vistas" fill={COLORS.gold} radius={[2, 2, 0, 0]} />
                  <Bar dataKey="carrito" name="Al carrito" fill={COLORS.green} radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="chart-card">
          <div className="chart-card__head">
            <h3>Alertas de stock bajo</h3>
            {onGoProducts && (
              <button type="button" className="link-arrow" style={{ background: "none", border: 0, padding: 0 }} onClick={onGoProducts}>
                Gestionar →
              </button>
            )}
          </div>
          {metrics.lowStockProducts.length === 0 ? (
            <div className="chart-empty">Todos los productos tienen 3 o más unidades.</div>
          ) : (
            <ul className="low-stock-list">
              {metrics.lowStockProducts.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <div>
                    <strong>{p.name}</strong>
                    <span className="muted">{p.brand}</span>
                  </div>
                  <span className={`low-stock-badge ${Number(p.stock) === 0 ? "is-zero" : ""}`}>
                    {Number(p.stock) === 0 ? "Agotado" : `${p.stock} u.`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="chart-card chart-card--full">
          <div className="chart-card__head">
            <h3 style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <MapPin size={16} style={{ color: "var(--gold)" }} /> Visitas por departamento
            </h3>
            <span className="muted">{locations.length} ubicaciones registradas (30 días)</span>
          </div>
          {locations.length === 0 ? (
            <div className="chart-empty">Aún no hay ubicaciones registradas por clientes.</div>
          ) : (
            (() => {
              const counts = new Map();
              locations.forEach((l) => {
                const d = l.department || "Otro";
                counts.set(d, (counts.get(d) || 0) + 1);
              });
              const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
              const max = sorted[0]?.[1] || 1;
              return (
                <ul className="dept-stats-list">
                  {sorted.map(([deptName, qty]) => (
                    <li key={deptName}>
                      <div className="dept-stats-list__top">
                        <strong>{deptName}</strong>
                        <span>{qty}</span>
                      </div>
                      <div className="dept-stats-list__bar">
                        <div style={{ width: `${Math.round((qty / max) * 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
