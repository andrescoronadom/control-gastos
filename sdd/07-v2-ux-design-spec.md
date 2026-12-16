# 07 — Especificación de Diseño UX/UI v2 (Design Spec)

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `07-v2-ux-design-spec.md` · **Estado:** `Aprobado (IA v2 definida)`  
> **Basado en:** [design.md](../design.md), [tokens.css](../src/presentation/styles/tokens.css) y las **15 pantallas** de referencia (operativas + Perfil)  

---

## 1. Coherencia Visual con el Sistema Vigente (*Light Fintech Ejecutivo*)

Aunque el documento original [02-ux-design-spec.md](./02-ux-design-spec.md) partió del esquema oscuro base, en la Fase 3 (aplicando los referentes visuales UI aprobados por el usuario) la aplicación evolucionó hacia la paleta **Light Fintech Ejecutivo** definida en [tokens.css](../src/presentation/styles/tokens.css), altamente afín a las capturas nuevas compartidas por el usuario (superficies limpias claras + Hero card esmeralda ejecutivo):

| Token CSS vigente | Valor | Uso en Funcionalidades v2 |
| :--- | :--- | :--- |
| `--bg-main` | `#F4F6FA` | Canvas principal de `Inicio`, `Movimientos`, `Tableros` y vistas modales. |
| `--bg-card` | `#FFFFFF` | Tarjetas de movimientos unificados, calendario mensual, gráficas y formularios. |
| `--bg-elevated` | `#EDF1F7` | Fondo de controles segmentados (`Lista \| Calendario \| Ingresos`, `Gasto \| Ingreso`, `Pagado \| Consumido`). |
| `--hero-gradient` | `#092620 → #0E6F55 → #138A6A` | Tarjeta **Balance del mes** en `Inicio` y Hero de **Pagado / Consumido** en `Tableros`. |
| `--semantic-success` | `#059669` | Ingresos (`+ $...`), apartado de ahorro, punto verde en calendario y metas saludables. |
| `--semantic-danger` | `#DC2626` | Gastos (`- $...`), punto rojo en calendario, alertas de presupuesto excedido (`≥ 100%`). |
| `--semantic-warning` | `#D97706` | Alertas de posibles duplicados (`RF-12`), cuotas pendientes y umbrales `75%–99%`. |
| `--surface-paper-bg` | `#F8FAFC` / `#0F172A` | Excepción Nivel 3 para revisión de ítems extraídos (OCR, PDF o texto natural). |
| Tipografía | `Inter` + `JetBrains Mono` | `font-variant-numeric: tabular-nums` obligatorio en cifras de balance, calendario, entradas y cuotas. |

---

## 2. Arquitectura de Información y Navegación Definitiva v2 (`P1–P3`)

### 2.1 Estructura de Navegación Aprobada
- **Barra inferior móvil (5 posiciones equilibradas, foco 100% operativo):**
  `1. Inicio (/)` | `2. Movimientos (/movimientos)` | **`3. + Agregar` (Botón Central Elevado → Sheet Multimodal)** | `4. Pedidos (/pedidos)` | `5. Tableros (/tableros)`.
- **Acceso a `6. Perfil & Gestión (/perfil · alias /gestion)`:**
  - En **móvil**: desde el **Avatar / Botón Perfil** ubicado en la esquina superior derecha del header de `Inicio` (sin competir en la barra inferior).
  - En **escritorio (`≥ 768px`)**: presente tanto en la **Sidebar lateral** como en el botón de Perfil del encabezado.

### 2.2 Árbol Oficial de Arquitectura de Información v2

```text
Control de Gastos v2
├── 1. Inicio (/)
│   ├── Header: Saludo + Nombre · Modo Privacidad (👁) · Sync Supabase · Avatar Perfil (/perfil)
│   ├── Selector rápido de Grupo + Navegador de Mes (< Mes Año >)
│   ├── Hero Card: Balance del mes (Balance = Ingresos − Gastos, sub-resumen desplegable Ingresos/Gastos, barra presupuesto grupo)
│   ├── Categorías Fijadas (+ Fijar categoría · máx. 3)
│   └── Últimos movimientos del grupo activo (Ingresos + / Gastos −) · Estado vacío [+ Ingreso | + Gasto | Por voz o texto]
├── 2. Movimientos (/movimientos)
│   ├── Header: Selector Grupo + ⇄ Recurrentes · Navegador de Mes
│   ├── Segmented Control: [ Lista | Calendario | Ingresos ]
│   └── Detalle (/gastos/:id · /ingresos/:id): Editar | Eliminar directo (con confirmación)
├── 3. + Agregar (Sheet Multimodal Central)
│   ├── Por voz o escribiendo (/asistente)
│   ├── Foto del ticket (/escanear: Capturar → Revisar → Clasificar + Split)
│   ├── Resumen o factura en PDF (/importar-pdf)
│   └── A mano (/gastos/nuevo con switcher [ Gasto | Ingreso ])
├── 4. Pedidos (/pedidos) [Conservado + PaymentAccount en RegisterPaymentSheet]
├── 5. Tableros (/tableros) [Análisis de Gastos (Pagado|Consumido, Presupuestos y Metas, Por categoría, Por medio de pago) + P&L]
└── 6. Perfil & Gestión (/perfil · alias /gestion) [Tarjeta Perfil, Categorías grilla, Medios de pago, Recurrentes, Grupos, Preferencias, Etiquetas #, Moneda, Apariencia, Integraciones/Datos, Notificaciones, Cerrar sesión]
```

---

## 3. Especificación de Flujos y Pantallas Nuevas

### 3.1 Menú Multimodal `+ Agregar` (`RF-23`)
Al pulsar `+ Agregar`, se abre un *Bottom Sheet* (`Sheet.tsx`) con fondo atenuado (`Obscuration`) y **4 opciones en columna única** (`≥ 56px` de alto cada una, Ley de Fitts):

```mermaid
flowchart TD
    ADD["Botón + Agregar"] --> MENU["Sheet Multimodal"]
    MENU -->|"1. Por voz o escribiendo"| VOICE["Asistente Rápido: Texto / Voz / Consultas"]
    MENU -->|"2. Foto del ticket"| SCAN["Escanear Factura (Cámara / Galería / LiveCamera)"]
    MENU -->|"3. Resumen / Factura PDF"| PDF["Importador PDF (Extracto o Comprobante)"]
    MENU -->|"4. A mano"| MANUAL["Formulario Gasto | Ingreso"]
```

Cada fila del menú muestra ícono en contenedor redondeado (`40×40px`), título claro y subtítulo descriptivo:
1. **Por voz o escribiendo** — *"Escríbelo o díctalo en tus palabras (ej. almuerzo 35.000)"*
2. **Foto del ticket o comprobante** — *"Cámara o galería con lectura automática"*
3. **Resumen o factura en PDF** — *"Importa movimientos de tu tarjeta o factura digital"*
4. **A mano** — *"Registra un gasto o un ingreso paso a paso"* (abre con selector `Gasto | Ingreso` en la parte superior).

---

### 3.2 `Inicio` Renovado: Balance del Mes, Privacidad y Categorías Fijadas (`RF-27`)

Organización limpia siguiendo **Patrón en Z** (sin racha, sin tarjeta de primeros pasos y sin bloques redundantes):

1. **Encabezado superior:**
   - Izquierda: **Saludo + Nombre de usuario** (ej. *"Hola, Andrés"*, tomado de la sesión Google o configurable en Perfil).
   - Derecha: Botón **Modo Privacidad** (`👁` / `👁‍🗨`, `aria-pressed`, `≥ 44px`), insignia de estado de nube (**Supabase** / `Local-First`) y **Avatar / Botón Perfil** (`→ /perfil`).
2. **Selector rápido de Grupo + Navegador de Mes:**
   - Pills de grupo (`Todos`, `Gastos Personales`, `Gastos Emprendimiento`, `Gastos Navidad`...) igual que en la versión actual.
   - Navegador `< Diciembre 2026 ⌄ >` con indicador `• Mes actual` (y retorno rápido al mes actual al explorar meses pasados).
3. **Hero Card (`HeroCard`) — Balance del mes:**
   - Cifra principal: **`Balance del mes`** = `Ingresos − Gastos` según el grupo y mes seleccionados, en `JetBrains Mono` grande (enmascarada como `$ ••••••` cuando el Modo Privacidad está activo).
   - Sub-resumen desplegable debajo: `Ingresos $X · Gastos $Y` (tocable para expandir/contraer detalle).
   - Barra de progreso del **presupuesto del grupo activo** (si existe un presupuesto definido para ese grupo).
4. **Categorías fijadas (`+ Fijar categoría`):**
   - Fila horizontal de tarjetas compactas para hasta 3 categorías fijadas por el usuario (ej. `Restaurante`, `Insumos`, `Medicamentos`) mostrando su gasto del mes (y tope si aplica) + botón `+ Fijar categoría` para elegir o quitar categorías pineadas.
5. **Últimos movimientos del grupo activo:**
   - Muestra los últimos 5 movimientos del grupo seleccionado (ingresos `+ $...` en verde y gastos `- $...`) con enlace `Ver todos → /movimientos`, o el **estado vacío accionable** con 3 botones directos (**`+ Ingreso`**, **`+ Gasto`**, **`Por voz o texto`**) y `Ver todos` cuando un grupo específico esté vacío.

---

### 3.3 Registro Unificado `Gasto | Ingreso` e Inline `+ Nueva` Categoría (`RF-22`, `RF-23`)

- En la parte superior de `Registro Manual` (y al elegir `A mano` en `+ Agregar`), se muestra un `SegmentedControl` **`Gasto | Ingreso`**.
- **Modo `Ingreso`:**
  - Monto hero + selector de divisa (`COP` / configurable).
  - Campo **`¿De qué es?`** con chips rápidos de 1 toque (`Sueldo`, `Freelance`, `Venta`, `Aporte`, `Otro`) + texto libre opcional.
  - Selector de **Grupo** (`Personal`, `Emprendimiento`, etc.), **Fecha** (`Hoy` por defecto) y **Medio de cobro** (`PaymentAccount` / `PaymentMethod`).
  - Bloque opcional colapsable **`Ahorro y recurrencia`**:
    - Campos sincronizados **Porcentaje (`%`) ↔ Monto (`COP`)** en unidad entera y selector opcional `Asignar a Meta de Ahorro` (alimenta el indicador `Ahorro del mes` y gráfica `Ahorro acumulado` en `Movimientos → Ingresos` y progreso de metas en `Tableros`).
    - Switch **`Repetir`**: al activarlo despliega selector de frecuencia (`Semanal`, `Quincenal`, `Mensual`, `Anual`) creando la plantilla recurrente automáticamente.
- **Modo `Gasto` (mejoras sobre `ManualExpensePage`):**
  - Mantiene todos los campos existentes (`Split`, `Vincular a Pedido`, detector de duplicados).
  - Agrega en el selector de categoría el botón **`+ Nueva`** en la esquina superior derecha para abrir un mini-sheet (`Nombre`, `Ícono`, `Color`, `Ámbito`) que guarda en Dexie y selecciona la categoría recién creada sin reiniciar el formulario.
  - Agrega campo opcional **`Cuotas (Tarjeta Crédito)`** (`1` de contado por defecto, o `2..60` cuotas) visible cuando `paymentMethod === 'credit_card'`, mostrando el cálculo inmediato: *"12 cuotas de $50.000/mes"* (`RF-30`).

---

### 3.4 Asistente Rápido `Por voz o escribiendo` (`RF-24`, `RF-28`)

Diseño en una sola vista limpia sin sobrecarga:
1. **Encabezado:** botón `← Volver` (`P3`) y botón `?` de ayuda rápida con ejemplos cortos (`"café 3500"`, `"harina 45000 emprendimiento"`, `"tv 600000 en 12 cuotas"`).
2. **Consultas rápidas locales (`Pregúntale a tu app`):** chips horizontales o en grilla (`Gastos del mes`, `Este año`, `En qué gasté más`, `Vs. mes pasado`, `Más grandes`, `Presupuestos`). Al pulsar uno, se inserta debajo una tarjeta clara de resultado calculado desde IndexedDB.
3. **Sección `"Lo que más anotas"`:** hasta 3–5 accesos frecuentes derivados del historial reciente (`Merchant · Monto · Categoría`); al pulsar cualquiera, abre la tarjeta de confirmación prellenada en 1 toque.
4. **Tarjeta de confirmación editable (cuando se analiza una entrada):**
   - Muestra campos detectados con insignia de confianza (`Verificado` / `Revisar`): Tipo (`Gasto | Ingreso`), Monto, Comercio/Concepto, Fecha, Grupo, Categoría, Método de pago y Cuotas (si aplica).
   - Botón primario `Confirmar y Guardar` + `Editar completo`. **Nunca guarda sin confirmación del usuario.**
5. **Barra inferior fija en zona del pulgar:** input `"Anota o pregunta…"` + botón adjuntar (`PDF` / `Foto`) + botón **Micrófono** (`≥ 48px`) con estado visual animado (`Escuchando…` + transcripción en vivo).

---

### 3.5 Importación PDF (`RF-25`) — Stepper `1 → 2`

1. **Paso 1 — Seleccionar PDF:** selector nativo `<input type="file" accept="application/pdf" />` (aplicando la lección móvil de evitar inputs `opacity-0` dentro de contenedores con `overflow-hidden`) + ayuda breve (*"Ideal para extractos bancarios, resúmenes de tarjeta o facturas electrónicas en PDF"*).
2. **Paso 2 — Revisar y Confirmar:**
   - **Si es un único comprobante/factura:** reutiliza la tarjeta clara Nivel 3 con monto, comercio, fecha, grupo y categoría editables.
   - **Si es un listado de movimientos (extracto):**
     - Barra superior de asignación rápida en lote (*Grupo destino*, botón *Marcar/desmarcar todos*).
     - Lista de tarjetas compactas (`PaperCard` / `Card`) con checkbox táctil (`≥ 44px`), fecha, descripción, monto tabular, selector individual de categoría y badge ámbar `! Posible duplicado` si coincide con un gasto ya registrado (`RF-12`).
     - Botón primario fijo: **`Importar N movimientos ($Total)`**.

---

### 3.6 `Movimientos`: Navegador Mensual + `Lista | Calendario | Ingresos` (`RF-26`, `RF-22`)

1. **Encabezado de página:**
   - Selector de **Grupo** (arriba) y botón compacto `⇄ Recurrentes (fijos)` en el encabezado.
   - **Navegador mensual:** `< Diciembre 2026 ⌄ >` con etiqueta `• Mes actual`.
   - **Control segmentado principal:** **`Lista` | `Calendario` | `Ingresos`**.
2. **Sub-vista `Lista`:**
   - Buscador + filtros (`Categoría`, `Medio de pago`, `Etiqueta #`).
   - Resumen numérico: `N movimientos · Ingresos +$X · Gastos −$Y`.
   - Timeline diario agrupado por fecha mostrando **Ingresos (`+ $...` en `#059669`)** y **Gastos (`- $...` en `#0F172A`)** juntos y ordenados cronológicamente.
   - Al tocar una fila abre el detalle (`/gastos/:id` o `/ingresos/:id`) con acciones directas **`Editar | Eliminar`** (confirmación explícita con `ConfirmDialog`, sin Papelera).
3. **Sub-vista `Calendario`:**
   - Tarjeta con grilla de 7 columnas (`L M X J V S D`).
   - Cada celda (`≥ 44px` de alto táctil) muestra el número del día, estado seleccionado (relleno sólido `#0E6F55` blanco), borde sutil en `Hoy`, y hasta 2 indicadores accesibles debajo del número: punto verde `#059669` si hubo ingresos y punto rojo `#DC2626` si hubo gastos (con `aria-label` descriptivo, ej. `"15 de diciembre: 1 ingreso, 2 gastos"` — cumplimiento WCAG/daltonismo).
   - Al tocar un día, la lista inferior filtra exclusivamente los movimientos de esa fecha (con total neto del día en la cabecera).
4. **Sub-vista `Ingresos`:**
   - Tarjeta resumen: **`Ingresos del mes`** + **`Ahorro del mes`** + barra de progreso hacia meta global o porcentaje ahorrado.
   - Botón primario `+ Nuevo ingreso`.
   - Lista `Entradas del mes` (tocar una permite editarla o eliminarla con confirmación).
   - Dos gráficas Recharts limpias: **`Ingresos (últimos 6 meses)`** (barras `#0E6F55`) y **`Ahorro acumulado (últimos 6 meses)`** (barras `#10B981`).

---

### 3.7 `Tableros` Ampliado: `Pagado | Consumido`, Metas y Medio de Pago (`RF-29`, `RF-30`)

Conserva las dos grandes pestañas de nivel superior (`Análisis de Gastos` | `Ganancias y Pérdidas P&L`):
- En **`Análisis de Gastos`**:
  - Hero Card con el total del periodo y conmutador **`Pagado | Consumido`** (con texto explicativo breve debajo: *"Pagado incluye solo la cuota del mes; Consumido suma el total de compras en cuotas"*).
  - Bloque **`Presupuestos y metas`**: muestra tanto los presupuestos activos (`RF-06`) como las **Metas de ahorro** (`RF-29`) con barras semánticas y botón para crear/aportar.
  - Donut **`Por categoría`** (ya existente) con fila interactiva por categoría.
  - Nueva tarjeta **`Por medio de pago`**: barras horizontales / filas con ícono del método (`Efectivo`, `Transferencia`, `Tarjeta Débito`, `Tarjeta Crédito`, `Otro`), porcentaje y monto total en `JetBrains Mono`.

---

### 3.8 `Perfil & Gestión` Renovado (`/perfil` · alias `/gestion`) (`RF-32` a `RF-34`)

Accesible desde el avatar de `Inicio` en móvil y desde la sidebar en escritorio, organiza la administración aislada (`P1`) con escaneo rápido (`Patrón de salto`):

1. **Hub principal `Perfil & Gestión`:**
   - **Tarjeta de Perfil / Cuenta:** avatar/inicial + nombre de usuario + estado de cuenta Google/Supabase activo.
   - **Accesos rápidos con conteo en tiempo real:**
     - `Categorías` (`/perfil/categorias`) — `N categorías`
     - `Medios de pago` (`/perfil/medios-pago`) — `N medios`
     - `Recurrentes` (`/perfil/recurrentes`) — `N fijos`
     *(Nota: `Presupuestos y Metas de Ahorro` se visualizan y gestionan directamente dentro de `Tableros`, manteniendo acceso directo desde ahí.)*
   - **Organización:**
     - `Grupos de gastos` (`/perfil/grupos` — Personal / Emprendimiento / Eventos)
     - `Preferencias` (`/perfil/preferencias` — `Inicio: Ambos | Solo gastos | Solo ingresos`, `Día inicio de mes 1–28`, `Grupo default`)
     - `Etiquetas #` (`/perfil/etiquetas` — CRUD transversal + enlace a movimientos filtrados)
   - **Personalización:**
     - `Moneda` (`COP` / `USD` / `MXN` / `EUR`)
     - `Apariencia`: control segmentado **`Oscuro | Claro | Sistema`** (alternando entre *Light Fintech* `#F4F6FA` y *Executive Cyber Command* `#0B1120` de [design.md](../design.md)).
   - **Integraciones y Datos:** `Sincronización Nube (Supabase / Google OAuth)`, `Conexión Google Sheets (Pedidos Web)`, `Motor OCR Dual (Gemini / OCR Local / Manual)`, `Importar datos (CSV / JSON)` y `Exportar mis datos (CSV / JSON)`.
   - **Seguridad y Cuenta:** `Notificaciones / Recordatorios locales` y `Cerrar sesión` + versión de la app (aislado al final como acción de salida, `P2`).
2. **Sub-vista `Categorías` (`+ Nueva`):**
   - Botón superior `+ Nueva` y **grilla de 3 columnas** en tarjetas limpias con ícono, nombre y contador real (`1 gasto`, `Sin gastos`), cerrando la grilla con una tarjeta punteada `+ Nueva`.
3. **Sub-vista `Medios de pago` (`+ Nuevo`):**
   - Agrupada en dos secciones: **`Débito, efectivo y transferencias`** y **`Crédito`** (mostrando badge `cuotas` junto a cada tarjeta de crédito), con ícono distintivo y conteo de movimientos por cuenta.

---

## 4. Estados del Sistema y Accesibilidad (`RNF-06`, `RNF-10`)

| Estado | Comportamiento UX Especificado |
| :--- | :--- |
| **Modo Privacidad activo (`👁‍🗨`)** | Reemplaza cifras monetarias visibles en `Inicio` y encabezados por `$ ••••••` manteniendo legibles etiquetas, porcentajes y gráficos estructurales; usa `aria-label="Monto oculto por modo privacidad"`. |
| **Micrófono no soportado / denegado** | Banner informativo no bloqueante: *"Tu navegador no soporta dictado directo o no tiene permiso. Escribe abajo en tus palabras."* El teclado y parser de texto siguen 100% activos. |
| **PDF sin texto (escaneado)** | Detecta que el texto extraído por `pdfjs-dist` es vacío/insuficiente y ofrece automáticamente renderizar la primera página a imagen y enviarla al flujo OCR existente (`RF-01`). |
| **PDF protegido con contraseña** | Muestra error claro sin tecnicismos: *"Este PDF tiene contraseña. Desbloquéalo antes de importarlo o sube una captura de pantalla."* |
| **Daltonismo** | Calendario, badges de ingreso/gasto y estados de meta combinan color + signo (`+` / `-`) + ícono + texto o `aria-label`. |
| **Movimiento (`prefers-reduced-motion`)** | Transiciones de bottom sheets, cambio de mes y pulsación del micrófono usan `--ease-executive` (`220ms`) y respetan `prefers-reduced-motion: reduce` ya configurado en [tokens.css](../src/presentation/styles/tokens.css). |
