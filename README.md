# IronGain SV — Tienda catálogo

Tienda web para IronGain SV (`@iron_gainsv`, Santa Ana, El Salvador): suplementos, maquinaria de gimnasio y gimnasio físico. Los pedidos se cierran por WhatsApp. El dueño administra todo desde `/admin`.

Stack: React 19 + Vite + React Router + Supabase (Postgres, Auth, Storage). CSS propio, sin frameworks de UI.

## Probar en local
z
```bash
npm install
npm run dev
```

Sin variables de entorno la tienda usa los datos de ejemplo de `src/data/fallbackData.js` y `/admin` muestra las instrucciones de configuración.

## Conectar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor** pega y ejecuta `supabase/schema.sql` y luego `supabase/analytics.sql`. Crean las tablas `products`, `gym_plans`, `site_settings`, `analytics_events`, el bucket `store-images` y las políticas RLS.
3. En **Authentication > Providers > Email** desactiva **Allow new users to sign up**. Después crea tu usuario en **Authentication > Users > Add user** (correo y contraseña). Esto es importante: las políticas de escritura aceptan a cualquier usuario autenticado, así que nadie más debe poder registrarse.
4. Copia `.env.example` a `.env` y completa:
   ```
   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-anon-key
   ```
5. Reinicia `npm run dev` y entra a `/admin`.

La anon key es pública por diseño; la seguridad la dan las políticas RLS (lectura pública solo de registros activos, escritura solo para usuarios autenticados). Nunca uses la `service_role` key en el frontend.

## Panel `/admin`

- **Productos:** crear, editar, duplicar, ocultar/mostrar, eliminar; precio, precio anterior, stock, variantes, especificaciones y subida de imágenes al bucket `store-images`.
- **Planes del gimnasio:** precios, período, beneficios, orden.
- **Configuración:** número de WhatsApp, barra superior, horarios, dirección, Instagram, Maps, texto de envíos.

Formato de campos de texto:

- Variantes (una por línea): `Blue Raspberry | 39.99 | 8` (precio y stock opcionales; si no hay, usan los del producto).
- Especificaciones (una por línea): `Estaciones: 4`.
- Descripción: las líneas que empiezan con `- ` se muestran como lista de beneficios.

## Despliegue en Vercel

1. Sube el repo y impórtalo en Vercel (preset Vite, build `npm run build`, salida `dist`).
2. Agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Environment Variables.
3. `vercel.json` ya incluye el rewrite de SPA (recargar `/admin`, `/suplementos`, `/producto/:slug` no da 404) y las cabeceras `X-Content-Type-Options`, `X-Frame-Options: DENY` y `Referrer-Policy`.

## Estructura

```
src/
  data/fallbackData.js   datos de ejemplo (sin Supabase)
  context/               catálogo (Supabase o fallback) y carrito (localStorage)
  lib/                   supabase, sanitización/validación, WhatsApp, helpers de producto
  components/            header, buscador, carrito lateral, tarjeta de producto, footer
  pages/                 Home, Catálogo, Detalle, Gimnasio
  admin/                 login y paneles de administración
supabase/schema.sql      tablas, RLS y storage
public/img/              imágenes de ejemplo
```

## Notas

- Los precios, existencias, horarios y planes de `fallbackData.js` y del seed SQL son de muestra. Ajústalos desde `/admin`.
- Las fotos de producto y del gimnasio incluidas son imágenes generadas, sin marcas. Reemplázalas con fotos reales subiéndolas en el admin (productos) o editando `public/img/` (gimnasio y portada).
- El carrito guarda solo id, variante y cantidad en `localStorage`; precio y stock se leen siempre del catálogo vigente.
