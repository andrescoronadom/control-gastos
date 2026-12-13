# Configuración de Sincronización en la Nube con Supabase (`RF-16`)

Esta guía te permite compartir automáticamente tus **gastos, fotos de facturas, grupos, categorías, presupuestos, pedidos, abonos y gastos recurrentes** entre tu celular y tu PC sin perder el modo *offline* local.

---

## Paso 1: Crear el proyecto y ejecutar el SQL en Supabase

1. Entra a [supabase.com](https://supabase.com), crea un proyecto gratuito (por ejemplo `control-gastos-qg`).
2. En el menú izquierdo ve a **SQL Editor → New query**.
3. Copia y pega todo el contenido de [schema.sql](./schema.sql) y pulsa **Run**.
   - Esto crea la tabla `public.sync_entities` con **Row Level Security (RLS)** (solo tu usuario ve sus datos), las vistas `v_expenses` / `v_orders` y el bucket privado `receipts` para tus comprobantes.

---

## Paso 2: Verificar autenticación Email + Contraseña

1. En Supabase ve a **Authentication → Providers → Email**.
2. Asegúrate de que **Enable Email provider** esté activado.
3. *(Opcional recomendado para uso personal)* Si quieres registrarte e ingresar de inmediato sin confirmar un correo electrónico, desactiva temporalmente **Confirm email** y guarda los cambios.

---

## Paso 3: Conectar las credenciales (Vercel o directamente en la app)

Obtén tu **Project URL** y tu **anon / publishable key** en **Project Settings → API** (o **Data API / API Keys**).

Tienes dos formas de conectarlas (puedes usar cualquiera):

- **Opción A — Variables globales en Vercel (recomendado):**
  1. En Vercel → tu proyecto `control-gastos` → **Settings → Environment Variables**, agrega:
     - `VITE_SUPABASE_URL` = `https://xxxx.supabase.co`
     - `VITE_SUPABASE_ANON_KEY` = `tu-anon-o-publishable-key`
  2. Haz un **Redeploy** en Vercel para que todos tus dispositivos queden conectados automáticamente.

- **Opción B — Directo desde la app:**
  1. Abre **Gestión → Configuración → Sincronización en la Nube (Supabase)**.
  2. Pega la URL y la Key y pulsa **Guardar credenciales Supabase**.

---

## Paso 4: Primer emparejamiento Celular → Nube → PC (para no perder los gastos ya guardados)

1. **Primero en tu celular:** abre la app, ve a **Gestión → Configuración → Sincronización en la Nube (Supabase)**, crea tu cuenta (`Crear cuenta` con tu correo y contraseña) o inicia sesión.
   - Al iniciar sesión, la app subirá automáticamente todos los costos y facturas que ya tenías guardados localmente en tu teléfono.
2. **Después en tu PC:** abre la web, ve a **Gestión → Configuración**, e inicia sesión con **el mismo correo y contraseña**.
   - Al instante descargará todo tu historial del celular y a partir de ese momento ambos dispositivos quedarán sincronizados automáticamente al registrar, editar o eliminar movimientos.
