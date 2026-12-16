# Brandbook y Sistema de Diseño UI v3 — Control de Gastos

> **Estado:** `En revisión para implementación por fases` · **Versión:** `3.0 ("Carbon & Lime Neo-Fintech + Pastel Tiles")`  
> **Ámbito:** Aplicación general de **Control de Gastos** (finanzas personales, bolsas de ingreso, emprendimiento, pedidos y P&L)  
> **Referencia base UX/Accesibilidad:** [design.md](../design.md) · [07-v2-ux-design-spec.md](./07-v2-ux-design-spec.md)

---

## 1. Identidad de Marca (Brandbook)

### 1.1 Posicionamiento y Esencia Visual

**Control de Gastos** evoluciona hacia una identidad **Neo-Fintech contemporánea de alto contraste**: sobria en sus contenedores estructurales, energética en sus puntos focales y cálida en la organización cotidiana de categorías y bolsas de ingreso.

El sistema v3 sintetiza los **tres referentes visuales** definidos para el producto:

1. **Referente 1 — Analytics Minimal + Lima (`Analítica clara`):**
   - Lienzo alabastro limpio (`#F7F8FA`) donde el contenido respira sin bordes pesados.
   - Controles segmentados en píldora con selección activa en **Lima Eléctrico** (`#C4F82A`) y texto negro carbono.
   - Gráficas de barras estilo cápsula con barras inactivas en gris frío (`#D0D4DC`), barra focal en **Lima Eléctrico** y etiquetas superiores conectadas con línea punteada vertical.
   - Mini-tarjetas KPI de 3 columnas con ícono cuadrado suave (`#F2F4F7`), cifra tabular fuerte y subtítulo breve.
2. **Referente 2 — Grilla de Tarjetas Pastel (`Clasificación cálida`):**
   - Grillas táctiles de 2–3 columnas con **fondos pastel curados** (7 tonos suaves de alta legibilidad) para **Bolsas de Ingreso** y **Categorías**.
   - Anatomía limpia: ícono monocromo en trazo negro dentro de un **círculo blanco puro** (`#FFFFFF`), nombre de la bolsa o categoría, cifra tabular directa y una tarjeta neutra `+` para crear nuevas.
   - En la parte superior: balance general de gran legibilidad seguido de conmutador `Gastos | Ingresos` y botón `+ Crear`.
3. **Referente 3 — Carbon Obsidian + Acid Lime (`Neobank Premium`):**
   - Tarjetas **Hero** oscuras en **Carbon Obsidian** (`#141517`) decoradas con anillos concéntricos geométricos sutiles (`rgba(255,255,255,0.045)`).
   - **Hero Home** con dock oscuro traslúcido de acciones rápidas (`+ Gasto`, `+ Ingreso`, `Escanear` / `Voz`) destacando la acción principal dentro de un círculo **Lima Eléctrico**.
   - **Hero Dual-Tone** (cabezote Lima Eléctrico acoplado a cuerpo Carbon) para destacar métricas de bolsas, portafolio o P&L.
   - Tooltips flotantes oscuros (`#181A1D`) en gráficas claras, botones de acción duales (`Carbon` vs. `Acid Lime`) y barra de navegación móvil limpia con **FAB central circular Carbon** e ícono Lima Eléctrico.

### 1.2 Principios de Marca v3

1. **Claridad de alto contraste:** Neutros alabastro y blanco puro como base para que las cifras tabulares sean escaneables en menos de 2 segundos.
2. **Energía focalizada (Regla `80 / 15 / 5`):**
   - `80%` superficies limpias (alabastro, blanco puro, grises suaves).
   - `15%` estructura Carbon Obsidian (tarjetas Hero, navegación activa, tipografía principal, tooltips).
   - `5%` acento **Lima Eléctrico** (`#C4F82A`) reservado estrictamente para el CTA principal, la barra focal de gráficas, el estado activo de píldoras y el punto de atención inmediato.
3. **Calidez táctil al organizar:** Las **Bolsas de Ingreso** y **Categorías** abandonan los contenedores grises idénticos y adoptan tarjetas pastel suaves que facilitan el reconocimiento visual instantáneo.
4. **Cero ruido decorativo:** Se reemplazan bordes gruesos por contraste suave entre `#F7F8FA` (fondo) y `#FFFFFF` (tarjeta) + sombras atmosféricas ligeras.

### 1.3 Identidad Verbal y Tono de Voz

- **Idioma y tono:** Español natural, cercano, directo y libre de jerga contable compleja o referencias a marcas comerciales previas.
- **Acciones claras en verbos concretos:** `"Nuevo gasto"`, `"Nuevo ingreso"`, `"Registrar pago"`, `"Crear bolsa"`, `"Administrar bolsas"`.
- **Feedback honesto y accionable:** Siempre indicar qué ocurrió y qué cifra cambió (`"Pago registrado correctamente"`, `"Bolsa de ingreso creada"`).
- **Regla de iconografía:** Trazo Lucide consistente (`1.75px` / `2px`), ícono monocromo dentro de contenedores circulares/cuadrados limpios. Para **Ingresos** se usa siempre flecha ascendente (`ArrowUpRight`), nunca flechas descendentes.

---

## 2. Sistema de Color y Tokens CSS (Light & Dark)

### 2.1 Paleta Principal (Brand & Surfaces)

| Token CSS | Rol UI | Modo Claro (Default) | Modo Oscuro (`data-theme="dark"`) | Uso principal |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-main` | Lienzo de página | `#F7F8FA` | `#0B0C0E` | Fondo general de la app |
| `--bg-card` | Superficie de tarjetas | `#FFFFFF` | `#15171B` | Cards, paneles, hojas blancas |
| `--bg-elevated` | Superficie secundaria | `#F0F2F5` | `#1F2228` | Contenedores de segmented control, chips |
| `--bg-input` | Campos de formulario | `#F4F5F7` | `#1B1E24` | Inputs monetarios, texto, selects |
| `--brand-obsidian` | Carbon Obsidian | `#141517` | `#1C1F24` | Hero Card, botones dark, tooltip, FAB |
| `--brand-obsidian-elevated` | Carbon Dock | `#222428` | `#272B32` | Dock de acciones dentro del Hero |
| `--brand-lime` | Lima Eléctrico (Acento) | `#C4F82A` | `#C4F82A` | CTA primario, píldora activa, barra focal |
| `--brand-lime-hover` | Hover sobre Lima | `#B5EA1E` | `#D2FA52` | Estado hover/active del acento |
| `--brand-ink-on-lime` | Tinta sobre Lima | `#111315` | `#111315` | **Obligatorio** sobre `#C4F82A` |
| `--brand-primary` | Alias semántico marca | `#141517` | `#C4F82A` | Títulos / foco principal por tema |
| `--text-primary` | Texto principal | `#111315` | `#F8FAFC` | Títulos, cifras clave, labels |
| `--text-secondary` | Texto secundario | `#525866` | `#C4C9D4` | Subtítulos, descripciones |
| `--text-muted` | Texto terciario / ejes | `#868C98` | `#8B92A0` | Ejes de gráficas, timestamps |
| `--border-subtle` | Separadores suaves | `#E6E8EC` | `#262A32` | Divisores finos e inputs |

### 2.2 Colores Semánticos (WCAG AA/AAA)

| Token CSS | Significado | Modo Claro | Modo Oscuro | Regla de uso |
| :--- | :--- | :--- | :--- | :--- |
| `--semantic-success` | Ingresos / Saludable / Pagado | `#16A34A` | `#4ADE80` | Textos de `+Ingreso`, badges OK |
| `--semantic-success-soft` | Fondo badge éxito | `#DCFCE7` | `rgba(74, 222, 128, 0.14)` | Píldoras positivas |
| `--semantic-warning` | Alerta consumo >= 80% / Abono | `#D97706` | `#FBBF24` | Advertencias de tope o saldo pendiente |
| `--semantic-danger` | Déficit / Vencido / Eliminar | `#DC2626` | `#F87171` | Sobregiro de bolsa, botones destructivos |
| `--semantic-info` | Informativo / Sincronización | `#2563EB` | `#60A5FA` | Estados informativos o enlaces |
| `--chart-inactive` | Barra no focal | `#D0D4DC` | `#2E333D` | Meses previos o barras de contexto |
| `--chart-expense` | Serie de gastos comparativos | `#141517` | `#E2E8F0` | Egresos en comparativas frente a `#C4F82A` |
| `--tooltip-bg` | Fondo Tooltip gráfica | `#181A1D` | `#22252A` | Tooltip flotante de alto contraste |

> **Regla estricta WCAG de contraste:** Nunca colocar texto blanco (`#FFFFFF`) sobre **Lima Eléctrico** (`#C4F82A`). Sobre Lima Eléctrico siempre debe ir `--brand-ink-on-lime` (`#111315`, ratio `~15.4:1`). En modo oscuro sobre fondo `#141517`, los números en `#C4F82A` alcanzan ratio `~13.8:1`.

### 2.3 Paleta Pastel Curada (Bolsas de Ingreso y Categorías)

| Token Pastel | Nombre | Fondo Claro | Fondo Oscuro | Uso recomendado |
| :--- | :--- | :--- | :--- | :--- |
| `--tile-mint` | Mint | `#D9FAD6` | `rgba(134, 239, 172, 0.16)` | Bolsa Personal / Sueldo / Insumos |
| `--tile-lavender` | Lavender | `#E6E3FA` | `rgba(196, 181, 253, 0.16)` | Bolsa Emprendimiento / Reembolsos / Tech |
| `--tile-butter` | Butter | `#FFF6BF` | `rgba(253, 224, 71, 0.16)` | Bolsa Ahorro / Metas / Servicios |
| `--tile-peach` | Peach | `#FFE5CC` | `rgba(253, 186, 116, 0.16)` | Restaurante / Alimentación / Premios |
| `--tile-blush` | Blush | `#FFD9DE` | `rgba(253, 164, 175, 0.16)` | Salud / Medicamentos / Suscripciones |
| `--tile-aqua` | Aqua | `#D0F0F5` | `rgba(103, 232, 249, 0.16)` | Transporte / Envíos / Educación |
| `--tile-sand` | Sand | `#FCE8CC` | `rgba(251, 191, 36, 0.14)` | Hogar / Mercado / Varios |
| `--tile-neutral` | Neutral Add | `#EAECEF` | `#22262E` | Tarjeta `+ Nueva` en grillas |

---

## 3. Tipografía y Cifras Monetarias

- **Tipografía de interfaz y display:** `'Plus Jakarta Sans', 'Inter', system-ui, sans-serif` (geométrica moderna, limpia en encabezados y chips).
- **Tipografía numérica tabular:** `'JetBrains Mono'` + `font-variant-numeric: tabular-nums` en montos, saldos, porcentajes y ejes para alineación vertical perfecta.

| Nivel | Tamaño / Line-Height | Peso | Tracking | Aplicación |
| :--- | :--- | :--- | :--- | :--- |
| `Display Hero` | `32px–36px / 1.1` | `700` | `-0.03em` | Balance del mes, Saldo total de bolsas |
| `Page Title` | `20px–22px / 1.2` | `700` | `-0.02em` | Título en AppShell (`Inicio`, `Tableros`, `Pedidos`) |
| `KPI Value` | `20px–24px / 1.15` | `700` | `-0.02em` | Cifras en tarjetas KPI (`tabular-nums`) |
| `Section Title` | `15px–16px / 1.3` | `600` | `-0.01em` | Encabezados de tarjetas y modales |
| `Body / Row Title` | `14px / 1.4` | `500–600` | `0` | Nombre de comercio, cliente, categoría |
| `Caption / Eyebrow` | `11px–12px / 1.3` | `600` | `+0.04em` | Etiquetas superiores (`SALDO DISPONIBLE`, subtextos) |

**Reglas monetarias heredadas y obligatorias:**
- Todos los montos muestran símbolo de moneda y separadores locales (`\$ 150.000`, `\$ 0`).
- Todos los inputs de dinero están **alineados a la derecha** y aplican **máscara de miles en tiempo real** mientras el usuario escribe.

---

## 4. Geometría, Espaciado, Elevación y Movimiento

- **Radios de borde:**
  - Tarjetas Hero y Modales (`Sheet`): `28px` (`rounded-[28px]`)
  - Tarjetas estándar (`Card`) y dock inferior: `24px` (`rounded-3xl`)
  - Tarjetas Pastel (`PastelTile`) de Bolsas y Categorías: `22px` (`rounded-[22px]`)
  - Inputs, Selects y Botones rectangulares: `16px–18px` (`rounded-2xl`)
  - Controles segmentados, chips, badges y FAB central: `9999px` (`rounded-full`)
- **Sombras atmosféricas (en lugar de bordes gruesos):**
  - `--shadow-card`: `0 2px 12px rgba(17, 19, 21, 0.04)`
  - `--shadow-hero`: `0 16px 36px rgba(17, 19, 21, 0.16)`
  - `--shadow-floating`: `0 8px 28px rgba(17, 19, 21, 0.08)`
- **Espaciado móvil:** Margen horizontal `16px`, separación vertical entre cards `14px–16px`, áreas táctiles mínimas `44px × 44px` (`min-h-11`).
- **Modales de formulario sin scroll:** Los modales (`Sheet` `lg` / `xl`) organizan pares de campos en grilla de 2 columnas para encajar en una sola vista sin scroll vertical.
- **Movimiento (`--ease-executive`):** `cubic-bezier(0.22, 1, 0.36, 1)` a `150ms–220ms`, desactivado automáticamente bajo `@media (prefers-reduced-motion: reduce)`.

---

## 5. Catálogo de Componentes UI v3

### 5.1 Hero Card (`HeroCard` — Carbon Obsidian & Dual-Tone)

1. **Variante Home (`variant="carbon"`):**
   - Fondo `#141517` con anillos concéntricos sutiles en la esquina superior derecha.
   - Etiqueta superior en gris claro (`BALANCE DEL MES`), cifra central blanca grande (`34px`), icono `👁` de Modo Privacidad.
   - **Quick Action Dock** integrado abajo en `#222428` (`rounded-2xl`, 3–4 acciones):
     - `+ Gasto` (botón circular principal `#C4F82A` con ícono `#111315`)
     - `+ Ingreso` (círculo translúcido con flecha ascendente)
     - `Escanear` (círculo translúcido con cámara)
     - `Voz / Texto` (círculo translúcido con micrófono)
2. **Variante Dual-Tone (`variant="dual"`, opcional en Bolsas / Tableros):**
   - Cabezote superior compacto en `#C4F82A` con texto `#111315` (título de bolsa o métrica clave + periodo).
   - Cuerpo inferior acoplado en `#141517` con cifra protagonista blanca, badge de variación porcentual y desglose de entradas/salidas.

### 5.2 Tarjetas Pastel (`PastelTile`) para Bolsas de Ingreso y Categorías

- Usada en la grilla de `/perfil/bolsas`, `/perfil/categorias` y el resumen de bolsas en `Movimientos → Ingresos`:
  - Fondo pastel curado (`Mint`, `Lavender`, `Butter`, `Peach`, `Blush`, `Aqua` o `Sand`).
  - Esquina superior izquierda: círculo blanco puro (`#FFFFFF`, `38px`) con el ícono Lucide en negro carbono (`#111315`).
  - Esquina superior derecha: menú sutil o badge compacto.
  - Parte inferior: nombre en `13px–14px semibold` (`#111315`) + valor monetario/conteo tabular (`#111315` o `#525866`).
  - Tarjeta final neutra (`#EAECEF`) con círculo blanco e ícono `+` para crear nueva bolsa o categoría.

### 5.3 Controles Segmentados (`SegmentedControl`)

- **Modo Principal (`Gasto | Ingreso`, `Análisis | Bolsas | P&L`, `Lista | Calendario | Ingresos`):**
  - Pista blanca o gris muy suave (`#FFFFFF` / `#F0F2F5`, `rounded-full`, `p-1`).
  - Píldora activa en **Lima Eléctrico** (`#C4F82A`) con texto `#111315` semibold.
- **Selector de Periodo compacto (`7d`, `Mes`, `Mes ant.`, `Año`, `Custom`):**
  - Chips redondeados; activo en Carbon (`#141517`) con texto blanco `#FFFFFF` (como los selectores `1D / 5D / 1M` del Referente 3).

### 5.4 Botones (`Button`)

| Variante | Fondo | Texto | Borde | Uso |
| :--- | :--- | :--- | :--- | :--- |
| `primary` | `#C4F82A` (hover `#B5EA1E`) | `#111315` (`600`) | Ninguno | Acción principal de página o modal (`Guardar`, `Crear`) |
| `dark` | `#141517` (hover `#222428`) | `#FFFFFF` (`600`) | Ninguno | Acción dual complementaria (ej. `Exportar`, `Escanear`) |
| `secondary` | `#FFFFFF` (hover `#F4F5F7`) | `#111315` (`500`) | `1px solid #E6E8EC` | Cancelar, volver, acciones neutras |
| `ghost` | `transparent` | `#525866` | Ninguno | Navegación contextual o acciones ligeras |
| `danger` | `#FEF2F2` / `#DC2626` | `#DC2626` / `#FFFFFF` | `1px solid #FECACA` | Eliminar o cancelar pedido |

### 5.5 Navegación (`AppShell`)

- **Barra Móvil Inferior:**
  - Barra blanca (`#FFFFFF/95 backdrop-blur`) con sombra flotante suave superior.
  - Ítem activo con barra indicadora superior corta en Carbon (`2px`), ícono y label `#111315` semibold; inactivos en `#868C98`.
  - **Botón Central (`+ Agregar`):** Círculo Carbon `#141517` elevado sutilmente con ícono `+` en **Lima Eléctrico** `#C4F82A`.
- **Sidebar Desktop:**
  - Fondo blanco limpio (`#FFFFFF`), encabezado `CONTROL DE GASTOS`, botón ancho `primary` (`#C4F82A` + `+ Agregar`) y enlaces con pill activa en `#141517` texto blanco (o `#F4F5F7` con barra lateral `#C4F82A`).

### 5.6 Gráficas y KPI Cards (`Charts` & `KpiCard`)

- **Gráfica de barras cápsula:**
  - Barras redondeadas (`radius={[10, 10, 10, 10]}` o `[8, 8, 4, 4]`), barras históricas en `#D0D4DC` y barra seleccionada / actual en `#C4F82A` con etiqueta superior en `#111315` bold.
- **Comparativa Ingresos vs. Gastos (Bolsas y P&L):**
  - Serie **Ingresos**: `#C4F82A` (Lima Eléctrico) o `#16A34A` según contraste sobre fondo claro.
  - Serie **Gastos**: `#141517` (Carbon Obsidian).
  - **Tooltip flotante:** Siempre oscuro (`#181A1D`), bordes `14px`, texto blanco con montos en `JetBrains Mono`.
- **KPI Strip 3-Up / 2×2:**
  - Tarjetas blancas limpias (`rounded-3xl`, sombra suave), ícono pequeño en contenedor `32px` `#F2F4F7`, cifra protagonista `20px bold tabular` y descripción en `12px` `#868C98`.

---

## 6. Mapa de Rediseño Pantalla por Pantalla

| Pantalla | Estado Actual (v2) | Rediseño Objetivo (v3) |
| :--- | :--- | :--- |
| **Inicio (`/`)** | Hero gradiente esmeralda + chips simples | **Hero Carbon Obsidian** con anillos sutiles + **Quick Action Dock** (`+ Gasto` en Lima, `+ Ingreso`, `Escanear`, `Voz`) + carrusel compacto de **Bolsas (Pastel)** y últimos movimientos limpios |
| **Movimientos (`/movimientos`)** | Cards con borde slate y barra esmeralda | `SegmentedControl` píldora (`#C4F82A`) para `[ Lista \| Calendario \| Ingresos ]`, en **Ingresos** mostrar **grilla Pastel de Bolsas** con saldo en vivo + gráfica cápsula |
| **+ Agregar & Formularios** | Botones esmeralda sobre fondo gris azulado | Sheet oscuro/claro elegante, selector `[ Gasto \| Ingreso ]` píldora Lima, inputs `#F4F5F7` limpios, botón sticky Lima Eléctrico (`#C4F82A` + tinta `#111315`) |
| **Pedidos (`/pedidos`)** | Tarjetas blancas con badges estándar | Buscador pill limpio, filtros en píldora, barra de cobro en Carbon/Lima y modal `RegisterPaymentSheet` con CTA Lima |
| **Tableros (`/tableros`)** | Tablist esmeralda, barras verde/naranja | Tablist píldora `[ Análisis \| Bolsas \| P&L ]` en Lima, periodo selector tipo Neobank (`7d \| Mes \| Año` en Carbon), barras cápsula Lima/Gris + Comparativa Lima vs Carbon + Tooltip oscuro `#181A1D` |
| **Perfil & Bolsas (`/perfil`)** | Cards blancas de lista uniforme | Cabecera limpia con tarjeta Carbon resumen de cuenta, **grilla 2×2 Pastel** en acceso rápido, `/perfil/bolsas` y `/perfil/categorias` con **Pastel Tile Grid** + tarjeta `+` neutra |

---

## 7. Plan de Implementación por Fases (V3.1 – V3.4)

Cada fase mantiene intacta toda la lógica de negocio, IndexedDB, pruebas existentes y accesibilidad WCAG, validando `typecheck`, `vitest` y `build` al cerrar cada paso:

1. **Fase V3.1 — Tokens Base, Tipografía y Primitivos UI:**
   - Cargar `Plus Jakarta Sans` en [index.html](../index.html).
   - Actualizar [tokens.css](../src/presentation/styles/tokens.css) e [index.css](../src/index.css) con la paleta Carbon & Lime + Pastel Tiles (Light & Dark).
   - Rediseñar primitivos en `src/presentation/components/ui/`: `Button.tsx`, `Card.tsx` (`HeroCard`), `SegmentedControl.tsx`, `StatusBadge.tsx`, `TextField.tsx`, `MoneyInput.tsx` y `Sheet.tsx`.
2. **Fase V3.2 — Navegación (`AppShell`) y `HomePage`:**
   - Actualizar barra inferior móvil (FAB Carbon + ícono Lima), sidebar desktop y `AddActionSheet`.
   - Rediseñar `HomePage` con **Hero Carbon Obsidian + Quick Action Dock**, resumen de bolsas y lista limpia de movimientos.
3. **Fase V3.3 — Grillas Pastel (`Bolsas de Ingreso` y `Categorías`) y `Movimientos`:**
   - Crear componente reutilizable `PastelTile` y aplicarlo en `IncomePocketsSection` (`/perfil/bolsas`), `IncomesPanel` (`/movimientos`) y `CategoryGridSection` (`/perfil/categorias`).
   - Actualizar calendario, filas `IncomeRow`/`ExpenseRow` y vistas de detalle.
4. **Fase V3.4 — Analítica Visual (`Tableros`), `Pedidos` y QA Final:**
   - Actualizar gráficas (`TrendChart`, `CategoryBreakdownChart`, `PocketComparisonChart`, `PocketFlowTrendChart`, `PnlComparisonChart`) con barras cápsula Lima/Gris, series Lima vs Carbon y tooltips `#181A1D`.
   - Pulir `DashboardPage`, `OrdersPage`, `OrderDetailPage`, contraste Dark/Light y correr suite completa + inspección en navegador móvil/escritorio.
