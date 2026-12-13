# 02 — Especificación de Diseño UX/UI (Design Spec)

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `02-ux-design-spec.md` · **Estado:** `Listo para revisión`  
> **Basado estrictamente en:** [design.md](../design.md)

---

## 1. Dirección Estética: *Executive Cyber Command*

La experiencia adopta el sistema de diseño definido en [design.md](../design.md), adaptado a un entorno financiero **mobile-first** donde la prioridad es registrar sin fricción en movimiento y leer cifras con precisión instantánea sin fatiga visual ni adornos innecesarios.

### 1.1 Tokens Cromáticos Obligatorios (WCAG AA/AAA)

| Token CSS | Valor Hex | Uso en Control de Gastos |
| :--- | :--- | :--- |
| `--bg-main` | `#0B1120` | Fondo raíz de la aplicación y barra de navegación inferior. |
| `--bg-card` | `#111827` | Tarjetas de resumen KPI, ítems del historial de gastos y contenedores de gráficas. |
| `--bg-elevated` | `#1E293B` | Modales, *bottom sheets* de filtros/captura, barra superior sticky y estado activo de chips. |
| `--bg-input` | `#0F172A` | Campos numéricos (monto, fecha, impuesto), buscador y selectores de grupo/categoría. |
| `--brand-accent` | `#38BDF8` | Cian Ejecutivo: CTA principal (`Registrar Gasto`, `Escanear Factura`), tab activa y foco. |
| `--semantic-success` | `#10B981` | Presupuesto saludable (`< 75%`), confianza OCR alta, guardado exitoso, pedido `Pagado` y ganancia neta en P&L. |
| `--semantic-warning` | `#F59E0B` | Presupuesto en alerta (`75%–99%`), campo OCR a revisar, pedido `Abonado` con saldo por cobrar. |
| `--semantic-danger` | `#EF4444` | Presupuesto excedido (`≥ 100%`), error de validación, pérdida neta en P&L, pedido vencido sin pagar y acciones destructivas. |
| `--surface-paper-bg` | `#F8FAFC` | **Excepción intencional de legibilidad (Nivel 3):** tarjetas de lectura prolongada para detalle completo de factura, resumen/recibo de pedido e ítems y vista previa de exportación. |
| `--surface-paper-fg` | `#0F172A` | Texto principal de alto contraste sobre `--surface-paper-bg`. |

*Textos sobre fondos oscuros:* `#F8FAFC` (primario), `#94A3B8` (secundario/ayuda), `#64748B` (deshabilitado/placeholder) y bordes sutiles `#1E293B` / `rgba(148, 163, 184, 0.16)`.

### 1.2 Tipografía, Escala Modular y Objetivos Táctiles
- **UI:** `Inter` (pesos `400`, `500`, `600`, `700`).
- **Cifras financieras, fechas, porcentajes y metadatos numéricos:** `JetBrains Mono` con `font-variant-numeric: tabular-nums` obligatorio para alinear columnas de montos, totales y KPIs.
- **Ritmo espacial:** Escala modular de `8px` (`4px` micro-ajuste, `8px`, `16px`, `24px`, `32px`).
- **Objetivos táctiles (Touch Targets & Ley de Fitts):**
  - En móvil (`< 768px`): todo control secundario, chip de categoría, tab inferior e input interactivo tiene altura mínima **`≥ 44px`**, y los botones o acciones clave (`Escanear Factura`, `Guardar Gasto`, `+ Registrar Pago`, botón central de cámara) cumplen **`≥ 48px × 48px`** ubicados en la zona natural del pulgar.
  - En escritorio (`≥ 768px`): altura mínima **`≥ 36px`**.

---

## 2. Aplicación de los Principios P1–P4 de `design.md`

### P1. Separación de Contextos (Operación vs. Pedidos vs. Control vs. Análisis vs. Gestión)
Para evitar sobrecarga cognitiva en pantalla pequeña, la interfaz separa estrictamente cinco contextos:
1. **Operación diaria (`Inicio` + Flujo de Registro):** foco total en capturar rápido (foto, manual o abono) y ver el pulso del día/mes sin formularios de configuración mezclados.
2. **Operación comercial (`Pedidos`):** lista de pedidos activos/entregados, saldos por cobrar y registro ágil de abonos.
3. **Control transaccional (`Movimientos`):** búsqueda, filtros combinados y revisión/edición de gastos pasados.
4. **Análisis (`Tableros`):** lectura estadística separada en dos sub-pestañas claras: `Gastos` y `Ganancias y Pérdidas (P&L)`.
5. **Administración (`Gestión`):** vive en su propia vista con pestañas dedicadas (`Grupos` | `Categorías` | `Presupuestos` | `Configuración`), evitando ensuciar la captura diaria con parámetros técnicos (moneda, API Key OCR, respaldos JSON).

### P2. Jerarquía de Acciones Explícita
- Máximo **1–2 acciones primarias** destacadas por pantalla o tarjeta:
  - En `Inicio`: `Escanear Factura` (Cian `#38BDF8` sólido) y `Registro Manual` (secundario destacado).
  - En `Revisión OCR`: `Confirmar y Guardar` (primario) y `Editar / Dividir` (secundario).
  - En `Detalle de Pedido`: `+ Registrar Pago` (primario cuando hay saldo pendiente) y `Avanzar Estado` (secundario destacado).
- Las acciones de apoyo (`Cambiar foto`, `Reintentar OCR`, `Vincular gasto directo`, `Exportar CSV`, `Duplicar`) se agrupan en una barra secundaria subordinada con menor peso visual.
- Las acciones destructivas (`Eliminar gasto`, `Cancelar pedido`, `Reembolsar pago`, `Archivar grupo`, `Restaurar respaldo`, `Borrar todos los datos`) se aíslan en una **Zona de Riesgo** visualmente separada y exigen diálogo/modal de confirmación explícita.

### P3. Navegación Persistente y Sin Callejones Sin Salida
- **Barra de navegación persistente:**
  - En móvil: *Bottom Navigation* fija de **5 destinos** (`Inicio` | `Pedidos` | `Movimientos` | `Tableros` | `Gestión`) con objetivos táctiles `≥ 44px` (`72px` de ancho en `360px`), accesibles con el pulgar.
  - En escritorio: *Sidebar* lateral izquierda fija conservando exactamente los mismos 5 destinos.
- **Retorno garantizado en subflujos:** Toda vista secundaria (`Escanear Factura`, `Registro Manual`, `Nuevo Pedido`, `Detalle de Pedido`, `Detalle de Factura`, `Editar Grupo`) muestra en su barra superior un botón visible **`← Inicio`** o **`← Volver`** que regresa al contexto previo preservando los filtros activos en URL (`?group=<id>&period=2026-12`). Ninguna pantalla atrapa al usuario.

### P4. Etiquetas Explícitas y Comparativa Escaneable
- **Etiquetas y unidades siempre visibles:** Todo campo numérico muestra su etiqueta fija encima del input (nunca solo placeholder), la unidad explícita (`COP`, `USD`, `%`) y texto de ayuda breve cuando aporta contexto (ej. *"Incluye propina o IVA si aplica al total"*).
- **Steppers Secuenciales Guiados:**
  - **Facturas (`RF-01`):** `1. Capturar Foto → 2. Revisar Datos → 3. Clasificar y Guardar`.
  - **Pedidos (`RF-18`):** `1. Pendiente → 2. En preparación → 3. Entregado`, con botón directo para avanzar al siguiente estado.
- **Comparativas Escaneables:**
  - **Foto vs. Extraído (Paso 2 OCR):** miniatura ampliable de la factura junto a los campos extraídos con semáforo de confianza (`Verde`: alta, `Ámbar`: revisar).
  - **Cruce P&L (`RF-20`):** bloque comparativo directo **Ingresos Cobrados** vs. **Gastos Operativos** = **Ganancia / Pérdida** alineado en `JetBrains Mono` (`tabular-nums`) para evaluar rentabilidad en menos de 2 segundos.

---

## 2.1 Heurísticas UX, Patrones de Lectura, Principios UI, Interacción y Movimiento (`design.md`)

Además de `P1–P4`, el diseño aplica de forma práctica las pautas ampliadas de [design.md](../design.md):

### A. 10 Heurísticas de Nielsen Aplicadas
1. **Visibilidad del estado del sistema:** indicador continuo de guardado local, progreso de compresión/OCR, estado de sincronización con Google Sheets (`Sincronizado` / `Pendiente` / `Offline`) y confirmación inmediata al guardar gastos o abonos.
2. **Relación con el mundo real:** lenguaje natural del negocio (*Anticipo*, *Saldo por cobrar*, *Domicilio / Recoger en Envigado*, *Ganancia / Pérdida*) evitando jerga técnica (`IndexedDB`, `UUID`, `Payload`).
3. **Control y libertad del usuario:** botones claros `← Volver` / `← Inicio`, opción de cambiar foto sin perder datos, edición de abonos y cancelación limpia de flujos.
4. **Consistencia y estándares:** mismas etiquetas, colores semánticos e íconos en `Inicio`, `Pedidos`, `Movimientos` y `Tableros`.
5. **Prevención de errores:** teclado numérico directo en montos, bloqueo de guardado en `Split` si `∑ asignaciones !== total`, detector de duplicados (`RF-12`) y validación de fechas antes de confirmar.
6. **Reconocimiento antes que recuerdo:** categorías y grupos más usados visibles como chips táctiles; datos del pedido web (`franja`, `método de entrega`, `total`) mostrados en contexto al registrar un pago.
7. **Flexibilidad y eficiencia:** registro manual `< 15s`, accesos rápidos `Hoy` / `Ayer`, y atajos de monto sugerido (`Saldo total` / `50% anticipo`) al cobrar pedidos.
8. **Diseño minimalista:** tarjetas limpias con datos escaneables; campos avanzados (`IVA`, `Etiquetas`, `Split`, `Vincular a Pedido`) colapsados en acordeón opcional.
9. **Recuperación ante errores:** mensajes claros y accionables (ej. *"Sin conexión con Google Sheets; tus pedidos locales siguen disponibles"* o fallback manual OCR conservando la foto).
10. **Ayuda contextual:** textos breves bajo campos clave (ej. *"Los gastos Personales no afectan la ganancia de tu emprendimiento"*).

### B. Patrones de Lectura y Principios Visuales UI
- **Patrón en F** en `Movimientos` y `Pedidos`: cliente/comercio, fecha de entrega y monto/saldo en las dos primeras líneas alineados al margen izquierdo-derecho para escaneo vertical rápido.
- **Patrón en Z** en `Inicio`: selector de grupo arriba a la izquierda → resumen financiero → diagonal hacia los CTAs primarios en la parte inferior del pulgar.
- **Patrón de Escaneo (*Skimming*):** anclas visuales en `JetBrains Mono` (`tabular-nums`), negritas en montos clave y separación con espacio activo/pasivo (`8px` modular).
- **Equilibrio, Contraste, Alineación, Repetición y Proximidad:** bordes izquierdos y totales numéricos alineados a la derecha, agrupación cercana de `(Grupo + Categoría + Método de pago)` y micro-espacios consistentes para reducir carga cognitiva.

### C. Principios de Interacción (Bruce Tognazzini)
- **Autonomía y Anticipación:** prellenar fecha `Hoy`, recordar el último grupo usado y sugerir en 1 toque el saldo pendiente exacto al registrar un pago de pedido.
- **Protección del trabajo del usuario (Auto-guardado de borradores):** todo formulario en curso (`Registro Manual`, `Paso 2/3 OCR`, `Nuevo Pedido`) guarda borrador automático en almacenamiento local para no perder datos si el usuario cambia a WhatsApp o la cámara cierra la pestaña.
- **Soporte para daltonismo:** ningún estado depende solo del color; todos combinan **color + ícono + etiqueta textual** (ej. `✓ Pagado`, `◔ Abonado`, `! Vencido`, `▲ Ganancia`, `▼ Pérdida`).

### D. 12 Principios de Movimiento (Sobriedad Ejecutiva)
- Transiciones rápidas (`150ms–240ms`) con curvas de **suavizado** (*Easing*) y respeto estricto a `@media (prefers-reduced-motion: reduce)`:
  - **Offset & Delay** sutil en aparición de tarjetas KPI del tablero; **Parenting y Transformación** en el avance del stepper (`1 → 2 → 3`) y estado del pedido; **Value Change** suave en contadores de saldo y barras de presupuesto; **Superposición + Oscurecimiento (Scrim)** en *bottom sheets* de pago y modales de confirmación; **Dimensionalidad** mediante elevación (`#111827` → `#1E293B`); **Dolly & Zoom** fluido al ampliar la foto de una factura o comprobante.

---

## 3. Mapa de Navegación y Arquitectura de Pantallas

```mermaid
flowchart TD
    NAV["Navegación Persistente (5 Tabs Móvil / Sidebar Desktop)"] --> HOME["Inicio (Operación Rápida)"]
    NAV --> PED["Pedidos (Órdenes y Pagos)"]
    NAV --> MOV["Movimientos (Historial y Búsqueda)"]
    NAV --> DASH["Tableros (Gastos | Ganancias y Pérdidas P&L)"]
    NAV --> MGMT["Gestión (Grupos | Categorías | Presupuestos | Config)"]

    HOME -->|"CTA 1: Escanear Factura"| OCR1["Paso 1: Capturar / Subir Foto"]
    OCR1 --> OCR2["Paso 2: Revisar OCR vs. Foto"]
    OCR2 --> OCR3["Paso 3: Clasificar Grupo/Categoría y Guardar"]
    OCR3 -->|"← Inicio (preserva filtro)"| HOME

    HOME -->|"CTA 2: Registro Manual"| MAN["Formulario Rápido (<15s)"]
    MAN -->|"← Inicio"| HOME

    PED -->|"Nuevo Pedido"| PED_NEW["Formulario de Pedido"]
    PED -->|"Tap en pedido"| PED_DET["Detalle de Pedido (Stepper + Abonos + Gastos Directos)"]
    PED_DET -->|"+ Registrar Pago"| PED_PAY["Modal / Sheet de Pago o Anticipo"]
    PED_DET -->|"← Volver"| PED

    MOV -->|"Tap en movimiento"| DET["Detalle de Gasto (Tarjeta Nivel 3 clara para factura/ítems)"]
    DET -->|"← Volver"| MOV
    DET -->|"Editar / Dividir"| MAN

    DASH --> DASH_EXP["Sub-tab: Análisis de Gastos"]
    DASH --> DASH_PNL["Sub-tab: Ganancias y Pérdidas (P&L)"]
```

---

## 4. Especificación de Vistas Clave (Mobile-First `360px–430px`)

### 4.1 Vista `Inicio` (Operación Rápida)
1. **Header compacto:** Selector rápido de grupo activo (`Todos` | `Personales` | `Emprendimiento` | `Navidad`) y periodo (`Este mes`).
2. **Hero Card de Pulso Financiero:** Total gastado del periodo en `JetBrains Mono` grande (`tabular-nums`), barra de progreso del presupuesto si existe, y píldora ejecutiva del negocio (*Cobrado en pedidos* vs. *Gastos emprendimiento* = resultado neto parcial) más desglose *Personal* vs. *Emprendimiento*.
3. **Bloque de Acciones Primarias (Thumb Zone):**
   - Botón primario ancho completo (`≥ 48px`): **Escanear Factura (Cámara / Galería)**.
   - Fila secundaria (`≥ 44px`): **Registro Manual** + acceso rápido **+ Nuevo Pedido / Abono**.
4. **Últimos movimientos y entregas próximas:** Tarjetas compactas con ícono de categoría, comercio, grupo (píldora), hora/fecha y monto tabular alineado a la derecha, más recordatorio breve de pedidos por entregar o cobrar hoy.

### 4.2 Flujo `Escanear Factura` (Stepper 3 Pasos — `RF-01`)
- **Barra superior:** `← Inicio` · Título `Registrar desde Factura` · Stepper `1 → 2 → 3`.
- **Paso 1 — Capturar Foto:**
  - Dos botones táctiles grandes (`≥ 56px`): `Tomar Foto` (abre cámara trasera `capture="environment"`) y `Elegir de Galería`.
  - Previsualización inmediata tras captura + barra de progreso mientras comprime (`≤ 350 KB`) y extrae datos.
  - Botón secundario visible en todo momento: `Completar manualmente con esta foto` (escape rápido si no hay internet o la tirilla está ilegible).
- **Paso 2 — Comparativa Escaneable (Foto vs. Extraído):**
  - Mitad superior (colapsable o sticky con botón `Ampliar factura`): imagen de la factura para lectura directa.
  - Mitad inferior: campos con etiqueta explícita + badge de confianza:
    - `Monto Total` (`COP`, `JetBrains Mono` grande).
    - `Comercio / Emisor`.
    - `Fecha de compra` (`YYYY-MM-DD`).
    - `Impuesto / IVA` (opcional, colapsado si es `0`).
  - Si hay ítems detectados, enlace `Ver detalle de ítems` que abre tarjeta de lectura en **superficie clara Nivel 3** (`#F8FAFC` / `#0F172A`).
- **Paso 3 — Clasificar y Guardar:**
  - Selector de **Grupo** (chips táctiles `≥ 44px`: *Gastos Personales*, *Gastos Emprendimiento*, *Gastos Navidad*...).
  - Selector de **Categoría** (cuadrícula de chips con ícono y sugerencia preseleccionada por el extractor).
  - Selector de **Método de pago** (`Efectivo`, `Débito`, `Crédito`, `Transferencia`).
  - Toggle opcional `Dividir entre grupos/categorías` (`RF-07`).
  - CTA único primario: `Guardar Gasto`.

### 4.3 Vista `Registro Manual` (`RF-02`)
Diseñada para completarse en `< 15 segundos` en una sola pantalla desplazable:
1. **Input de Monto Hero:** Grande, centrado, teclado numérico móvil (`inputmode="decimal"`), etiqueta superior `Monto del gasto (COP)`.
2. **Fila rápida Grupo + Fecha:** Selector de grupo (recuerda el último usado o el filtro activo) + fecha (`Hoy` por defecto con accesos rápidos `Hoy` / `Ayer`).
3. **Chips de Categoría:** Categorías ordenadas por frecuencia de uso (con *Restaurante*, *Medicamentos*, *Recreación*, *Insumos* visibles sin abrir menús anidados).
4. **Comercio / Nota breve** + **Método de pago**.
5. **Acordeón opcional:** `Adjuntar foto`, `Dividir factura (Split)`, `Vincular a Pedido (gasto directo)` o `Etiquetas`.
6. **Footer sticky:** Botón primario `Guardar Gasto` (`≥ 48px`).

### 4.4 Vista `Movimientos` y `Detalle de Gasto` (`RF-08`, `RF-09`)
- **Barra de búsqueda** sticky + fila horizontal deslizable de filtros rápidos (`Periodo`, `Grupo`, `Categoría`, `Método de pago`, `Con factura`).
- **Lista agrupada por día** con subtotal diario en `JetBrains Mono` (`tabular-nums`).
- **Detalle de Gasto (Excepción Nivel 3):** Al tocar un movimiento con factura o múltiples ítems/divisiones, el desglose detallado tipo recibo digital y visor de comprobante se presenta sobre tarjeta clara (`#F8FAFC` / `#0F172A`) para garantizar lectura prolongada sin halación, manteniendo el header de navegación oscuro con `← Volver`.

### 4.5 Vista `Tableros` (`RF-05`, `RF-06`, `RF-20`)
Incluye dos sub-pestañas superiores claras (`≥ 44px`): **`Análisis de Gastos`** | **`Ganancias y Pérdidas (P&L)`**.

#### Sub-pestaña 1: `Análisis de Gastos`
- **Filtros globales arriba:** `Periodo` (`7D`, `Mes`, `Mes ant.`, `Año`, `Rango`) + `Grupo` (`Todos` o grupo específico).
- **Cuadrícula de KPIs (2×2 en móvil, 4×1 en escritorio):**
  1. `Total Gastado` (comparación `%` vs. periodo anterior).
  2. `Promedio Diario`.
  3. `Emprendimiento vs. Personal` (proporción `%`).
  4. `Categoría #1` (mayor impacto).
- **Visualizaciones:**
  1. **Distribución por Categoría:** Gráfica donut/barras horizontales + tabla escaneable ordenada de mayor a menor con monto tabular y `%`.
  2. **Evolución Temporal:** Gráfica de barras o línea por día/semana/mes con tooltip táctil limpio.
  3. **Comparativa por Grupo:** Barras de progreso de presupuesto por cada grupo activo (*Personales*, *Emprendimiento*, *Navidad*) con semáforo (`#10B981`, `#F59E0B`, `#EF4444`).
  4. **Top Comercios y Métodos de Pago.**

#### Sub-pestaña 2: `Ganancias y Pérdidas (P&L)` (`RF-20`)
- **Alcance explícito por defecto:** Selecciona grupos de negocio (`business`) con chips para incluir campañas (`event`, ej. *Gastos Navidad*) y un switch opcional `Incluir gastos personales` (apagado por defecto para no contaminar la rentabilidad del emprendimiento).
- **Comparativa Escaneable Hero (`P4`):**
  - Bloque de 3 cifras tabulares de alto contraste: **`Ingresos Cobrados`** vs. **`Gastos Operativos`** = **`Ganancia / Pérdida de Caja`** (verde `#10B981` si `≥ 0`, rojo `#EF4444` si `< 0`) junto al **`Margen %`**.
- **KPIs Complementarios (2×2):**
  1. `Ventas Totales (Pedidos)`.
  2. `Cartera / Saldo por Cobrar` (en ámbar `#F59E0B` si `> 0`, enlace directo a pedidos pendientes de pago).
  3. `Resultado Proyectado` (`Ventas − Gastos`).
  4. `Ticket Promedio por Pedido`.
- **Gráficas P&L:**
  1. **Barras comparativas por mes/semana:** Ingresos cobrados vs. Gastos + línea de utilidad neta.
  2. **Rentabilidad por Pedido / Campaña:** ranking de pedidos con gastos directos vinculados (`orderId`) y desglose por grupo.

### 4.6 Vista `Gestión` (`P1` — Pestañas Dedicadas)
Pestañas horizontales claras (`≥ 44px`): **`Grupos`** | **`Categorías`** | **`Presupuestos`** | **`Configuración`**.
- **Grupos:** Crear/editar/archivar grupos, definir tipo (`Personal`, `Emprendimiento`, `Evento/Campaña`), color, ícono y presupuesto. Zona de riesgo aislada para archivar/eliminar.
- **Categorías:** Crear/editar categorías, ámbito (`Personal`, `Emprendimiento`, `Ambos`), ícono y color.
- **Presupuestos:** Configurar alertas de umbral (`75%` y `100%`) por grupo o categoría.
- **Configuración:** Moneda principal (`COP`, `USD`...), motor OCR (`Gemini IA con API Key` vs. `Local Offline Tesseract`), sección **Conexión Google Sheets (Pedidos Web)** (`<APPS_SCRIPT_WEB_APP_URL>`, `<FINANCE_API_TOKEN>`, botón `Probar conexión`, switch `Sincronizar estados y pagos al Sheet` y marca de última sincronización), **Exportar CSV (Movimientos, Pedidos, Pagos y P&L)**, **Respaldo / Restauración JSON**, indicador de almacenamiento local y **Zona de Riesgo** (`Borrar base local` con doble confirmación).

### 4.7 Vista `Pedidos` y `Detalle de Pedido` (`RF-18`, `RF-19`, `RF-21`)
- **Listado `Pedidos`:**
  - **Barra de sincronización superior:** botón **`↻ Sincronizar`** (`≥ 44px`) con indicador visible de estado (`Sincronizado hace X min` | `Sincronizando...` | `Modo offline — caché local`).
  - **Resumen superior compacto:** `# Pendientes`, `# Para entregar hoy/próximos` y `Total por Cobrar` (`JetBrains Mono`).
  - **Filtros rápidos:** `Todos` | `Pendientes` | `Con saldo` | `Entregados` | `Cancelados`, más filtro por grupo (*Emprendimiento*, *Navidad*) y buscador por cliente/producto.
  - **Tarjeta de Pedido (`P2`, `P4`, Patrón F):** Muestra nombre de cliente, badge discreto de origen (`Web` si vino de Google Sheets o `Manual`), resumen del pedido, fecha de entrega + franja (`Mañana`/`Tarde`) y método (`Domicilio` / `Recoger en Envigado`), insignia de estado operativo, insignia de pago apta para daltonismo (`! Sin pagar` rojo, `◔ Abonado` ámbar, `✓ Pagado` verde), barra de progreso `Pagado / Total`, saldo pendiente tabular y **1 acción primaria directa (`≥ 48px`)** (`+ Registrar Pago` si falta saldo, o `Marcar Entregado` si ya está pagado).
- **Detalle de Pedido:**
  - **Header con retorno (`P3`):** `← Pedidos` + título de orden.
  - **Stepper Secuencial de Estado (`P4`):** `1. Pendiente → 2. En preparación → 3. Entregado` con botón directo para avanzar fase.
  - **Tarjeta de Comprobante / Resumen (Excepción Nivel 3 `#F8FAFC` / `#0F172A`):** detalle limpio tipo orden de compra con ítems, totales, historial cronológico de abonos/pagos (con miniatura ampliable de transferencia si se adjuntó) y gastos directos vinculados (`orderId`) mostrando el margen directo del pedido.
  - **Zona de Riesgo (`P2`):** `Reembolsar pago` o `Cancelar pedido` aislados con confirmación explícita.

---

## 5. Catálogo de Estados de Interfaz

| Estado | Comportamiento Esperado |
| :--- | :--- |
| **Estado vacío (sin gastos)** | Ilustración sobria + mensaje claro + 2 CTAs directos (`Escanear primera factura` / `Registrar gasto manual`). |
| **Estado vacío en filtro/búsqueda** | Mensaje indicando qué filtros están activos + botón en 1 toque `Limpiar filtros`. |
| **Cargando / Procesando OCR** | *Skeleton* en tarjetas o indicador de progreso claro (`Comprimiendo imagen...` → `Leyendo factura...`) con botón `Cancelar y llenar manual`. |
| **Error de OCR o Sin Conexión** | Banner ámbar (`#F59E0B`) no bloqueante: *"No se pudo leer automáticamente la factura. Tu foto quedó guardada; completa los datos abajo"*. |
| **Posible Duplicado (`RF-12`)** | Alerta ámbar antes de guardar mostrando el gasto similar existente lado a lado (`P4`) para confirmar si es nuevo o cancelar. |
| **Pedido con saldo vencido** | Etiqueta roja `#EF4444` si la fecha de entrega ya pasó y el pedido sigue en `Sin pagar` o `Abonado`, con acceso en 1 toque a `+ Registrar Pago`. |
| **Resultado P&L en pérdida** | Tarjeta de resultado en rojo `#EF4444` con signo `-` explícito y desglose de las 3 categorías de gasto que más pesaron en el periodo. |
| **Cancelar pedido con anticipo** | Modal de advertencia (`P2`) indicando el monto ya abonado y ofreciendo marcar los pagos asociados como `Reembolsado` o conservar el registro histórico antes de confirmar. |
| **Confirmación Destructiva (`P2`)** | Modal explícito en `#1E293B` detallando qué se eliminará y botón rojo `#EF4444` (`Eliminar definitivamente`). |
