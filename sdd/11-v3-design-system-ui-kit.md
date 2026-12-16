# Sistema de Diseño y UI Kit v3 — Control de Gastos

> **Estado:** `Listo para revisión` · **Sistema:** *Carbon & Lime Neo-Fintech + Pastel Tiles* (`v3.0`)  
> **Documento padre:** [10-v3-brandbook-and-ui-spec.md](./10-v3-brandbook-and-ui-spec.md) · **Referencia UX base:** [design.md](../design.md)  
> **Metodología:** *Atomic Design* (Tokens → Átomos → Moléculas → Organismos) mapeado `1:1` con `src/presentation/components/ui/`

---

## 1. Arquitectura del Sistema de Diseño y Capas de Tokens

El sistema de diseño separa los **valores primitivos** de los **tokens semánticos de tema** (Light/Dark) y de los **contratos de cada componente** del UI Kit, garantizando consistencia visual, contraste WCAG AAA sobre acentos y cambios de tema sin romper reglas de negocio.

```mermaid
flowchart TD
    P["1. Primitive Tokens (Carbon, Lime, Alabaster, 7 Pastel Hues, Escala 4px)"] --> S["2. Semantic Tokens (:root Light / data-theme='dark')"]
    S --> A["3. Átomos UI (Button, StatusBadge, FilterChip, TextField, MoneyInput, IconBadge, Pickers)"]
    S --> M["4. Moléculas (Card, HeroCard, QuickActionDock, PastelTile, SegmentedControl, KpiCard, MonthNavigator)"]
    A --> O["5. Organismos (Sheet, ConfirmDialog, AppShell, MovementRow, ChartCard)"]
    M --> O
```

### 1.1 Tokens CSS Semánticos (Light & Dark)

Archivo destino en implementación (Fase V3.1): `src/presentation/styles/tokens.css`.

```css
:root {
  /* 1. Superficies base (Regla 80% Neutros Alabastro) */
  --bg-main: #F7F8FA;
  --bg-card: #FFFFFF;
  --bg-elevated: #F0F2F5;
  --bg-input: #F4F5F7;

  /* 2. Marca (15% Carbon Obsidian + 5% Acid Lime) */
  --brand-obsidian: #141517;
  --brand-obsidian-elevated: #222428;
  --brand-lime: #C4F82A;
  --brand-lime-hover: #B5EA1E;
  --brand-ink-on-lime: #111315;
  --brand-primary: #141517;

  /* 3. Tipografía y bordes */
  --text-primary: #111315;
  --text-secondary: #525866;
  --text-muted: #868C98;
  --border-subtle: #E6E8EC;

  /* 4. Semánticos WCAG AA/AAA */
  --semantic-success: #16A34A;
  --semantic-success-soft: #DCFCE7;
  --semantic-warning: #D97706;
  --semantic-warning-soft: #FEF3C7;
  --semantic-danger: #DC2626;
  --semantic-danger-soft: #FEE2E2;
  --semantic-info: #2563EB;
  --semantic-info-soft: #DBEAFE;

  /* 5. Paleta Pastel Curada (Bolsas de Ingreso y Categorías) */
  --tile-mint: #D9FAD6;
  --tile-lavender: #E6E3FA;
  --tile-butter: #FFF6BF;
  --tile-peach: #FFE5CC;
  --tile-blush: #FFD9DE;
  --tile-aqua: #D0F0F5;
  --tile-sand: #FCE8CC;
  --tile-neutral: #EAECEF;

  /* 6. Visualización de datos */
  --chart-inactive: #D0D4DC;
  --chart-focus: #C4F82A;
  --chart-expense: #141517;
  --tooltip-bg: #181A1D;

  /* 7. Tipografía */
  --font-sans: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

  /* 8. Espaciado (base 4px), Radios, Sombras y Movimiento */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;

  --radius-sm: 12px;
  --radius-md: 16px;
  --radius-tile: 22px;
  --radius-card: 24px;
  --radius-hero: 28px;
  --radius-full: 9999px;

  --shadow-card: 0 2px 12px rgba(17, 19, 21, 0.04);
  --shadow-floating: 0 8px 28px rgba(17, 19, 21, 0.08);
  --shadow-hero: 0 16px 36px rgba(17, 19, 21, 0.16);
  --shadow-tooltip: 0 10px 24px rgba(17, 19, 21, 0.24);

  --ease-executive: cubic-bezier(0.22, 1, 0.36, 1);
  --duration-fast: 150ms;
  --duration-base: 220ms;

  /* 9. Capas Z-Index */
  --z-base: 0;
  --z-sticky: 20;
  --z-nav: 30;
  --z-overlay: 40;
  --z-modal: 50;
  --z-toast: 60;
}

:root[data-theme='dark'] {
  --bg-main: #0B0C0E;
  --bg-card: #15171B;
  --bg-elevated: #1F2228;
  --bg-input: #1B1E24;

  --brand-obsidian: #1C1F24;
  --brand-obsidian-elevated: #272B32;
  --brand-lime: #C4F82A;
  --brand-lime-hover: #D2FA52;
  --brand-ink-on-lime: #111315;
  --brand-primary: #C4F82A;

  --text-primary: #F8FAFC;
  --text-secondary: #C4C9D4;
  --text-muted: #8B92A0;
  --border-subtle: #262A32;

  --semantic-success: #4ADE80;
  --semantic-success-soft: rgba(74, 222, 128, 0.14);
  --semantic-warning: #FBBF24;
  --semantic-warning-soft: rgba(251, 191, 36, 0.14);
  --semantic-danger: #F87171;
  --semantic-danger-soft: rgba(248, 113, 113, 0.14);
  --semantic-info: #60A5FA;
  --semantic-info-soft: rgba(96, 165, 250, 0.14);

  --tile-mint: rgba(134, 239, 172, 0.16);
  --tile-lavender: rgba(196, 181, 253, 0.16);
  --tile-butter: rgba(253, 224, 71, 0.16);
  --tile-peach: rgba(253, 186, 116, 0.16);
  --tile-blush: rgba(253, 164, 175, 0.16);
  --tile-aqua: rgba(103, 232, 249, 0.16);
  --tile-sand: rgba(251, 191, 36, 0.14);
  --tile-neutral: #22262E;

  --chart-inactive: #2E333D;
  --chart-expense: #E2E8F0;
  --tooltip-bg: #22252A;
  color-scheme: dark;
}
```

**Breakpoints responsivos:** `sm: 640px` (móvil ancho / grilla 2 cols), `md: 768px` (sidebar desktop, modales centrados, botones compactos `36px`), `lg: 1024px` (layouts analíticos ampliados).

---

## 2. Inventario Maestro del UI Kit (16 Componentes)

| # | Nivel | Componente | Ruta en el proyecto | Estado |
| :-: | :--- | :--- | :--- | :--- |
| **1** | Átomo | `Button` | `src/presentation/components/ui/Button.tsx` | Rediseñar + nueva variante `dark` y tamaño `sm`/`icon` |
| **2** | Átomo | `StatusBadge` | `src/presentation/components/ui/StatusBadge.tsx` | Rediseñar + nuevo tono `lime` |
| **3** | Átomo | `FilterChip` | `src/presentation/components/ui/FilterChip.tsx` | **Nuevo v3** (píldoras `lime` / `obsidian`) |
| **4** | Átomo | `TextField` | `src/presentation/components/ui/TextField.tsx` | Rediseñar superficie `#F4F5F7` y foco Carbon/Lime |
| **5** | Átomo | `MoneyInput` | `src/presentation/components/ui/MoneyInput.tsx` | Rediseñar superficie `#F4F5F7` (conserva máscara + alineación derecha) |
| **6** | Átomo | `IconRegistry` & `IconBadge` | `src/presentation/components/ui/icon-registry.ts` + `IconBadge.tsx` | Extender contenedores `circle-white`, `soft-square`, `lime-circle` |
| **7** | Átomo | `ColorSwatchPicker` & `IconPicker` | `ColorSwatchPicker.tsx` & `IconPicker.tsx` | Alinear paleta pastel + acentos y anillo Carbon/Lime |
| **8** | Molécula | `Card` & `PaperCard` | `src/presentation/components/ui/Card.tsx` | Rediseñar con `--shadow-card` sin bordes pesados |
| **9** | Molécula | `HeroCard` & `QuickActionDock` | `Card.tsx` + `src/presentation/components/ui/QuickActionDock.tsx` | Rediseñar `variant="carbon"` y `variant="dual"` |
| **10** | Molécula | `PastelTile` | `src/presentation/components/ui/PastelTile.tsx` | **Nuevo v3** (tarjetas pastel de Bolsas y Categorías) |
| **11** | Molécula | `SegmentedControl` | `src/presentation/components/ui/SegmentedControl.tsx` | Rediseñar pista pill + `tone?: 'lime' \| 'obsidian'` |
| **12** | Molécula | `MonthNavigator` & `KpiCard` | `MonthNavigator.tsx` + `src/presentation/components/ui/KpiCard.tsx` | Rediseñar cápsula + **Nuevo** `KpiCard` 3-up |
| **13** | Organismo | `Sheet` & `ConfirmDialog` | `Sheet.tsx` & `ConfirmDialog.tsx` | Rediseñar radios `28px`, fondo `--bg-card` y regla cero-scroll |
| **14** | Organismo | `AppShell` (Nav + FAB + Sidebar) | `src/presentation/components/layout/AppShell.tsx` | Barra inferior blanca + FAB Carbon/Lime + Sidebar limpio |
| **15** | Organismo | `ExpenseRow` & `IncomeRow` | `src/presentation/components/expenses/ExpenseRow.tsx` & `incomes/IncomeRow.tsx` | Estandarizar tarjetas limpias + flecha ascendente en ingresos |
| **16** | Organismo | `ChartCard` & Gráficas Recharts | `src/presentation/components/charts/*` | Barras cápsula `#D0D4DC`/`#C4F82A`, series Lima/Carbon, Tooltip `#181A1D` |

---

## 3. Especificación Detallada por Componente

### 3.1 Átomos

#### 1. `Button` (`src/presentation/components/ui/Button.tsx`)

- **Props extendidas:** `variant?: 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger'`, `size?: 'sm' | 'md' | 'lg' | 'icon'`, `fullWidth?: boolean`, `loading?: boolean`.
- **Dimensiones (Ley de Fitts):**
  - `lg`: `min-h-12 px-5 text-base rounded-2xl` (CTAs sticky, acciones principales de formulario).
  - `md`: `min-h-11 md:min-h-9 px-4 text-sm rounded-2xl` (estándar móvil 44px, escritorio 36px).
  - `sm`: `min-h-9 px-3 text-xs rounded-xl` (solo acciones secundarias compactas en cards/headers).
  - `icon`: `h-11 w-11 md:h-9 md:w-9 rounded-full` (botones circulares `<`, `>`, privacidad `👁`).

| Variante | Default | Hover / Active | Focus-visible | Disabled / Loading | Modo Oscuro |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `primary` | Fondo `#C4F82A`, texto `#111315` (`600`) | `#B5EA1E` / `scale-[0.98]` | Anillo `2px solid #141517` offset `2px` | `opacity-50 pointer-events-none` | Igual + anillo `#C4F82A` |
| `dark` | Fondo `#141517`, texto `#FFFFFF` (`600`) | `#222428` | Anillo `2px solid #C4F82A` offset `2px` | `opacity-50` | Fondo `#F8FAFC`, texto `#111315` |
| `secondary` | Fondo `#FFFFFF`, borde `#E6E8EC`, texto `#111315` | Fondo `#F4F5F7` | Anillo `2px solid #141517` | `opacity-50` | Fondo `#15171B`, borde `#262A32`, texto `#F8FAFC` |
| `ghost` | Fondo transparente, texto `#525866` | Fondo `#F0F2F5`, texto `#111315` | Anillo `2px solid #141517` | `opacity-50` | Texto `#C4C9D4`, hover `#1F2228` |
| `danger` | Fondo `#DC2626`, texto `#FFFFFF` | Fondo `#B91C1C` | Anillo `2px solid #DC2626` | `opacity-50` | Fondo `#EF4444`, texto `#FFFFFF` |

#### 2. `StatusBadge` (`src/presentation/components/ui/StatusBadge.tsx`)

- **Props:** `tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'lime'`, `label: string`.
- **Anatomía:** Píldora `rounded-full px-2.5 py-1 text-xs font-semibold leading-none`, siempre combinando `color + ícono Lucide 14px + texto` (accesible para daltonismo).
- **Tono nuevo `lime`:** Fondo `#C4F82A`, texto `#111315`, sin borde — usado para destacar variaciones positivas sobre Hero Carbon o badges `"cuotas"` / `"En rango"`.

#### 3. `FilterChip` *(Nuevo v3 — `src/presentation/components/ui/FilterChip.tsx`)*

- **Props:** `selected: boolean`, `tone?: 'lime' | 'obsidian'`, `icon?: ReactNode`, `badge?: string`, `onClick`.
- **Comportamiento:**
  - `tone="lime"` (grupos, categorías, bolsas): inactivo en `#FFFFFF` con sombra suave `--shadow-card`; activo en `#C4F82A` con texto `#111315` (`font-semibold`) y `×` opcional al limpiar filtro.
  - `tone="obsidian"` (selectores de rango temporal `7d / Mes / Año`): activo en `#141517` con texto `#FFFFFF`.

#### 4. `TextField` y 5. `MoneyInput` (`TextField.tsx`, `MoneyInput.tsx`)

- **Superficie unificada:** Fondo `--bg-input` (`#F4F5F7` en Light, `#1B1E24` en Dark), `rounded-2xl`, borde sutil `1px solid transparent` que cambia a `1.5px solid #141517` (`#C4F82A` en Dark) al enfocar (`focus-within`).
- **Estados:**
  - `Error`: borde `#DC2626` + mensaje `role="alert"` con `AlertCircle`.
  - `Disabled / ReadOnly`: `opacity-65 cursor-not-allowed`.
- **Reglas obligatorias en `MoneyInput`:**
  - `variant="hero"` (`min-h-13 px-4 text-2xl font-bold`) vs. `variant="field"` (`min-h-11 md:min-h-10 px-3.5 text-sm font-semibold`).
  - Símbolo fijo a la izquierda (`\$`) y cifra `font-mono-tabular text-right` con máscara de miles aplicada en cada pulsación.

#### 6. `IconRegistry` & `IconBadge` (`icon-registry.ts` + `IconBadge.tsx`)

- **Estándar Lucide:** `strokeWidth={1.75}` en tarjetas/navegación, `2` en botones primarios.
- **3 contenedores definidos por `IconBadge`:**
  1. `circle-white`: círculo `h-9 w-9 rounded-full bg-white text-[#111315]` (exclusivo sobre `PastelTile`).
  2. `soft-square`: cuadrado redondeado `h-9 w-9 rounded-xl bg-[#F0F2F5] text-[#111315]` (dentro de `KpiCard` y listas).
  3. `lime-circle`: círculo `h-11 w-11 rounded-full bg-[#C4F82A] text-[#111315]` (acción principal en Hero Dock y FAB).

#### 7. `ColorSwatchPicker` & `IconPicker`

- Mantienen `role="radiogroup"` y diseño compacto (`h-8 w-8`) para cero scroll dentro de modales.
- `ColorSwatchPicker` prioriza los 7 tonos pastel + colores semánticos curados, marcando la selección con check `#111315` (o `#FFFFFF` si el swatch es oscuro) y anillo `#141517`.

---

### 3.2 Moléculas

#### 8. `Card` & `PaperCard` (`src/presentation/components/ui/Card.tsx`)

- **`Card`:** `rounded-3xl p-4`, fondo `--bg-card` (`#FFFFFF`), sombra `--shadow-card` sin bordes pesados (en Dark: borde `1px solid #262A32`). Variante `elevated` usa `--bg-elevated` (`#F0F2F5`).
- **`PaperCard`:** Se preserva la excepción de legibilidad Nivel 3 (`#F8FAFC` / `#111315`, borde `dashed`) para comprobantes de gasto y resúmenes de pedido.

#### 9. `HeroCard` & `QuickActionDock` (`Card.tsx` + `QuickActionDock.tsx`)

- **Variante `carbon` (Inicio `/`):**
  - Contenedor `rounded-[28px] bg-[#141517] text-white p-5 shadow-[var(--shadow-hero)] relative overflow-hidden`.
  - Patrón decorativo de anillos concéntricos (`border-white/[0.05]`) en la esquina superior derecha, `pointer-events-none`.
  - Cifra protagonista `32px–36px font-bold font-mono-tabular`, botón de privacidad `👁` en `#222428` y desglose colapsable `Ingresos · Gastos`.
  - **`QuickActionDock` integrado:** franja `#222428 rounded-2xl p-2 grid grid-cols-4 gap-1.5` con acciones circulares (`+ Gasto` destacado en `#C4F82A` con tinta `#111315`; `+ Ingreso` con `ArrowUpRight`, `Escanear` y `Voz` en `#2E3138` texto blanco).
- **Variante `dual` (Bolsas / Tableros):**
  - Cabezote superior en `#C4F82A` (`text-[#111315] px-5 py-3 flex items-center justify-between`) con título de vista y rango/bolsa activa.
  - Cuerpo inferior acoplado en `#141517` (`text-white p-5`) con cifra disponible, badge `lime` o `danger` y 3 métricas en línea.

#### 10. `PastelTile` *(Nuevo v3 — `src/presentation/components/ui/PastelTile.tsx`)*

- **Props:** `title: string`, `amountText?: string`, `subtitle?: string`, `icon: string`, `pastelTone: 'mint' | 'lavender' | 'butter' | 'peach' | 'blush' | 'aqua' | 'sand' | 'neutral'`, `selected?: boolean`, `onClick?: () => void`, `onActionClick?: () => void`.
- **Anatomía (fiel al Referente 2):**
  - Superficie `rounded-[22px] p-3.5 min-h-[116px] flex flex-col justify-between transition-executive`.
  - Fila superior: `IconBadge variant="circle-white"` a la izquierda + botón de 3 puntos (`MoreVertical`) o indicador de selección a la derecha.
  - Bloque inferior: `title` (`13px font-semibold text-[#111315] truncate`) + `amountText` (`14px font-bold font-mono-tabular text-[#111315]`).
  - Variante `add` (`pastelTone="neutral"`): fondo `#EAECEF`, centrado con círculo blanco `h-10 w-10` e ícono `Plus` en `#111315`.
  - **Mapeo automático por defecto:** `Bolsa Personal → mint`, `Bolsa Emprendimiento → lavender`, `Bolsa Ahorro → butter`; categorías rotan entre `peach`, `blush`, `aqua`, `sand`, `mint`, `lavender`.

#### 11. `SegmentedControl` (`SegmentedControl.tsx`)

- Pista `rounded-full bg-[#F0F2F5] p-1` (sin borde pesado).
- Opción activa (`role="radio"`, `aria-checked="true"`):
  - `tone="lime"` (default): `bg-[#C4F82A] text-[#111315] font-semibold rounded-full shadow-xs`.
  - `tone="obsidian"`: `bg-[#141517] text-white font-semibold rounded-full shadow-xs`.
- Opción inactiva: `text-[#525866] hover:text-[#111315]`.

#### 12. `MonthNavigator` & `KpiCard` (`MonthNavigator.tsx` + `KpiCard.tsx`)

- **`MonthNavigator`:** Cápsula blanca limpia (`rounded-3xl bg-white shadow-[var(--shadow-card)]`) con botones circulares `#F4F5F7` (`<` / `>`) y título centrado `Plus Jakarta Sans` + píldora sutil `Mes actual` (o enlace `Volver al mes actual`).
- **`KpiCard` *(Nuevo v3)*:** Basada en el Referente 1: `Card` compacto (`p-3.5 space-y-2`) con `IconBadge variant="soft-square"`, cifra `text-xl font-bold font-mono-tabular`, subtítulo `text-xs text-[#868C98]` y `StatusBadge` opcional para tendencias (`+18%`, `Saludable`, `Déficit`).

---

### 3.3 Organismos

#### 13. `Sheet` & `ConfirmDialog` (`Sheet.tsx`, `ConfirmDialog.tsx`)

- Superficie `bg-[var(--bg-card)] rounded-t-[28px] md:rounded-[28px] shadow-[var(--shadow-hero)]` con backdrop `bg-[#111315]/55 backdrop-blur-[3px]`.
- Handle superior móvil discreto (`w-10 h-1 rounded-full bg-[#D0D4DC]`).
- **Tamaños y regla anti-scroll:** Se mantienen `size="md" | "lg" | "xl"` y la disposición interna en grillas de 2 columnas para que ningún modal de formulario genere scroll vertical en escritorio o móvil estándar.
- **`ConfirmDialog`:** Usa `Button variant="danger"` o `variant="dark"` + `Button variant="secondary"`.

#### 14. `AppShell` (`src/presentation/components/layout/AppShell.tsx`)

- **Header móvil / escritorio:** Fondo transparente o alabastro translúcido (`bg-[var(--bg-main)]/90 backdrop-blur`), título `20px–22px font-bold`, botones circulares `44px` (`bg-white shadow-[var(--shadow-card)]`) para atrás (`<`), privacidad (`👁`) y perfil/nube.
- **Bottom Nav Móvil (`< 768px`):**
  - Barra blanca flotante `rounded-t-3xl bg-white/95 backdrop-blur border-t border-[#E6E8EC]/70 shadow-[var(--shadow-floating)]`.
  - 4 rutas (`Inicio`, `Movimientos`, `Pedidos`, `Tableros`) con barra indicadora superior corta (`w-5 h-0.5 rounded-full bg-[#141517]`) cuando está activa.
  - **FAB Central (`+ Agregar`):** Botón circular elevado `h-12 w-12 rounded-full bg-[#141517] text-[#C4F82A] shadow-md` (`border-2 border-white`).
- **Sidebar Desktop (`>= 768px`):**
  - Fondo `--bg-card`, marca `FINANZAS · Control de Gastos`, CTA primario ancho en `#C4F82A` (`+ Agregar`) y navegación con enlace activo en `#141517` texto blanco (`#C4F82A` con tinta `#111315` en Dark).

#### 15. `MovementRow` (`ExpenseRow.tsx` & `IncomeRow.tsx`)

- **Contrato común:** `min-h-14 rounded-2xl bg-[var(--bg-card)] shadow-[var(--shadow-card)] px-3.5 py-2.5` sin bordes gruesos.
- **Izquierda:** Ícono en contenedor suave (`38px rounded-2xl`):
  - En `IncomeRow`: siempre `ArrowUpRight` sobre `#DCFCE7` texto `#16A34A` (Light) / `rgba(74,222,128,0.16)` texto `#4ADE80` (Dark).
  - En `ExpenseRow`: ícono de categoría con tinte suave (`15%` de su color).
- **Centro:** Título (`14px font-semibold`) + línea secundaria (`Bolsa / Grupo · Método de pago · Fecha`).
- **Derecha:** Monto `font-mono-tabular font-bold` (`+#16A34A` para ingresos, `#111315` para gastos) o máscara `\$ ••••••` en Modo Privacidad.

#### 16. `ChartCard` y Estándar Recharts (`src/presentation/components/charts/*`)

| Aspecto | Regla Visual v3 |
| :--- | :--- |
| **Gráfica de tendencia / mes** | Barras tipo cápsula (`radius={[8, 8, 8, 8]}`), barras pasadas `#D0D4DC`, barra actual/focal `#C4F82A` |
| **Comparativa Ingresos vs. Gastos** | Ingresos `#C4F82A` (borde sutil `#A3D916` en Light si es necesario) vs. Gastos `#141517` (Dark: `#E2E8F0`) |
| **Donut de Categorías** | Segmentos usando los colores curados con separador blanco `#FFFFFF` (`strokeWidth={3}`) y cifra total centrada en `Plus Jakarta Sans` + `JetBrains Mono` |
| **Tooltip Flotante** | Fondo `#181A1D`, `borderRadius: 14px`, sin borde blanco grueso, texto blanco `#FFFFFF` con cifras en `JetBrains Mono` |
| **Ejes y Grid** | Sin eje vertical visible, líneas de guía punteadas `stroke="#E6E8EC"`, ticks `11px` `#868C98` |

---

## 4. Guía Rápida Do / Don't para Implementación

| Hacer (Do) | Evitar (Don't) |
| :--- | :--- |
| Usar siempre tinta `#111315` sobre fondos `#C4F82A`. | Colocar texto blanco `#FFFFFF` o gris claro sobre `#C4F82A`. |
| Reservar `#C4F82A` para 1 acción focal o estado activo por bloque. | Pintar tarjetas enteras o múltiples botones seguidos en `#C4F82A`. |
| Usar `PastelTile` con ícono negro en círculo blanco para Bolsas y Categorías. | Usar colores neón saturados en todas las tarjetas de una grilla. |
| Usar `MoneyInput` (alineado a la derecha, máscara de miles, símbolo de moneda). | Crear inputs numéricos libres sin máscara ni símbolo. |
| Mantener todos los modales de formulario en 2 columnas sin scroll vertical. | Apilar 6–8 inputs en una sola columna dentro de un `Sheet`. |
