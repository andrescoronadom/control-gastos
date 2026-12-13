# Configuración de Sincronización en la Nube con Supabase + Cuenta Google (`RF-16`)

Esta guía te permite compartir automáticamente tus **gastos, fotos de facturas, grupos, categorías, presupuestos, pedidos, abonos y gastos recurrentes** entre tu celular y tu PC iniciando sesión con tu **misma cuenta de Google**, sin perder el modo *offline* local.

---

## Paso 1: Crear el proyecto y ejecutar el SQL en Supabase

1. Entra a [supabase.com](https://supabase.com) con tu cuenta de Google y abre o crea tu proyecto (`control-gastos-qg`).
2. En el menú izquierdo ve a **SQL Editor → New query**.
3. Copia y pega todo el contenido de [schema.sql](./schema.sql) y pulsa **Run**.
   - Esto crea la tabla `public.sync_entities` con **Row Level Security (RLS)** (solo tu cuenta ve sus datos), las vistas `v_expenses` / `v_orders` y el bucket privado `receipts` para comprobantes.

---

## Paso 2: Activar inicio de sesión con Google (Google OAuth)

1. En Supabase ve a **Authentication → Providers → Google** y copia la **Callback URL (for OAuth)** (tiene forma `https://<TU-PROYECTO>.supabase.co/auth/v1/callback`).
2. Ve a [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials) (con tu misma cuenta de Google):
   - Si no tienes pantalla de consentimiento configurada, créala en **OAuth consent screen** (*External*, nombre de app *Control de Gastos Qué Gusto* y agrega tu correo como *Test user*).
   - Crea un **Create Credentials → OAuth client ID → Web application**:
     - **Authorized JavaScript origins:** `https://control-gastos-kappa-weld.vercel.app`
     - **Authorized redirect URIs:** pega exactamente `https://<TU-PROYECTO>.supabase.co/auth/v1/callback`
   - Copia el **Client ID** y el **Client Secret**.
3. Regresa a Supabase → **Authentication → Providers → Google**:
   - Activa **Enable Sign in with Google**.
   - Pega **Client ID** y **Client Secret** y guarda.
4. En Supabase → **Authentication → URL Configuration**:
   - **Site URL:** `https://control-gastos-kappa-weld.vercel.app`
   - **Redirect URLs:** agrega `https://control-gastos-kappa-weld.vercel.app/**` (y opcionalmente `http://localhost:5173/**` para pruebas locales).

---

## Paso 3: Conectar las variables en Vercel (importante usar la URL `https://` y la clave pública)

En Supabase → **Project Settings → API** (o **Data API / API Keys**):
- **Project URL:** empieza por `https://` (ej. `https://abcdefghijkl.supabase.co`).
- **Publishable / Anon Key:** empieza por `sb_publishable_...` o `eyJ...`. *(Nunca uses `sb_secret_...` en el frontend).*

Configúralas en **Vercel → `control-gastos` → Settings → Environment Variables**:
- `VITE_SUPABASE_URL` = `https://<TU-PROYECTO>.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = `sb_publishable_...`

Luego haz **Redeploy** en Vercel.

---

## Paso 4: Primer emparejamiento Celular → Nube → PC (sin perder tus gastos locales)

1. **Primero en tu celular:** abre la app, ve a **Gestión → Configuración → Sincronización en la Nube (Supabase)** y pulsa **Continuar con Google** con tu cuenta.
   - Al volver de Google, la app subirá automáticamente todos los costos y facturas que ya tenías guardados en tu teléfono.
2. **Después en tu PC:** abre la web, entra a **Gestión → Configuración** y pulsa **Continuar con Google** con **la misma cuenta**.
   - Descargará todo tu historial del celular y ambos dispositivos quedarán sincronizados automáticamente.
