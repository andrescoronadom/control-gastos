# 05 — Plan de Implementación Incremental (Implementation Plan)

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `05-implementation-plan.md` · **Estado:** `Listo para revisión`

---

## 1. Enfoque de Entrega Incremental

La construcción sigue un esquema vertical por fases: cada fase deja la aplicación compilando, probada y usable en un teléfono móvil real o emulado (`375×812`).

---

## 2. Fases de Construcción

### Fase 0 — Base del Proyecto, Design System y PWA
**Objetivo:** Tener el cascarón móvil-first navegable con los tokens de [design.md](../design.md) y entorno de pruebas listo.
- Inicializar proyecto con **Vite + React 19 + TypeScript (strict) + Tailwind CSS v4**.
- Configurar fuentes (`Inter` y `JetBrains Mono` con `tabular-nums`) y archivo `tokens.css` (`#0B1120`, `#111827`, `#1E293B`, `#0F172A`, `#38BDF8`, `#10B981`, `#F59E0B`, `#EF4444`, y excepción Nivel 3 `#F8FAFC` / `#0F172A`).
- Configurar `vite-plugin-pwa` (manifest, íconos, caché offline de assets).
- Implementar `AppShell`: barra de navegación inferior en móvil de **5 destinos** (`Inicio`, `Pedidos`, `Movimientos`, `Tableros`, `Gestión`, con `≥ 44px`), sidebar en escritorio y barra superior con enlace de retorno `← Inicio` (`P3`).
- Configurar **Vitest + React Testing Library + fake-indexeddb**.
- **Criterio de salida:** Build exitoso, PWA instalable en local, `npm.cmd run test` ejecutando prueba de humo en verde y validación visual a `375px` de ancho sin desbordamiento horizontal.

---

### Fase 1 — Dominio, Persistencia Local (Dexie) y Gestión de Grupos/Categorías
**Objetivo:** Base de datos local operativa con catálogo inicial y administración aislada (`P1`).
- Implementar entidades y utilidades puras en `src/domain/` (`money.ts`, `split-validator.ts`, `duplicate-detector.ts`).
- Implementar `dexie-db.ts` (v1), repositorios `DexieGroupRepository`, `DexieCategoryRepository`, `DexieSettingsRepository` y `seeds.ts` (*Gastos Personales* `personal`, *Gastos Emprendimiento* `business`, *Gastos Navidad* `event`, más categorías iniciales incluyendo *Restaurante*, *Medicamentos*, *Recreación*).
- Construir vista `Gestión` (`P1`) con pestañas `Grupos` | `Categorías` | `Presupuestos` | `Configuración`, permitiendo elegir `groupKind` al crear/editar grupos y archivado seguro con confirmación (`P2`).
- **Criterio de salida:** Pruebas unitarias de `money.ts` y pruebas de integración en `fake-indexeddb` para crear, editar y archivar grupos/categorías sin perder integridad.

---

### Fase 2 — Registro Manual Rápido (`RF-02`) y Movimientos (`RF-08`, `RF-09`)
**Objetivo:** Poder usar la app diariamente para registrar y consultar gastos en `< 15s`.
- Implementar `DexieExpenseRepository` y casos de uso `createExpense`, `updateExpense`, `deleteExpense`, `listExpenses`.
- Construir `ManualExpensePage` con input numérico hero (`COP`), selector de grupo, chips táctiles de categoría (`≥ 44px`), método de pago (`RF-08`), etiquetas visibles sobre cada campo (`P4`) y detector de duplicados (`RF-12`).
- Construir `HomePage` con resumen rápido del mes, accesos primarios (`Escanear Factura` / `Registro Manual`) y últimos 5 movimientos.
- Construir `MovementsPage` con búsqueda por texto, filtros combinados y `ExpenseDetailPage` (incluyendo tarjeta clara **Nivel 3** para lectura de comprobante e ítems).
- **Criterio de salida:** Registrar un gasto manual completo en móvil, filtrarlo en `Movimientos`, editarlo y eliminarlo con confirmación explícita (`P2`).

---

### Fase 3 — Captura de Foto y Extracción de Facturas (`RF-01`)
**Objetivo:** Tomar foto a una factura o subirla de galería y convertirla en gasto validado mediante el stepper `1 → 2 → 3`.
- Implementar `CanvasImageCompressor` (`≤ 350 KB`, WebP/JPEG, ancho máximo `1400px`).
- Implementar puerto `IReceiptExtractor` y sus dos adaptadores:
  1. `GeminiVisionExtractor` (Structured JSON Output usando API Key o proxy configurado).
  2. `TesseractOfflineExtractor` + `ReceiptHeuristicParser` (parser de totales, fechas e IVA para modo offline).
- Construir `ScanReceiptPage` con stepper secuencial (`P4`):
  - **Paso 1:** Captura por cámara trasera (`capture="environment"`) o galería + compresión.
  - **Paso 2:** Comparativa escaneable lado a lado (miniatura ampliable de factura vs. campos extraídos con semáforo de confianza verde/ámbar).
  - **Paso 3:** Asignación de grupo, categoría sugerida y método de pago.
  - Fallback garantizado a edición manual conservando la foto si falla el OCR o no hay red.
- **Criterio de salida:** Tests unitarios del `ReceiptHeuristicParser` con muestras de tirillas reales anonimizadas, test de flujo del stepper con extractor mockeado y fallback offline verificado.

---

### Fase 4 — Registro de Pedidos, Pagos/Abonos, Gastos Directos y Sync Google Sheets (`RF-18`, `RF-19`, `RF-21`)
**Objetivo:** Controlar pedidos de clientes (locales y sincronizados desde el Google Sheets web), anticipos, saldos por cobrar y gastos vinculados por pedido.
- Implementar `order-balance.ts` (cálculo de total cobrado, saldo pendiente, estado de pago y manejo de reembolsos) y `DexieOrderRepository` (`orders` y `orderPayments`).
- Generar `docs/apps-script/FinanceSyncService.gs` (con instrucciones breves para pegarlo en el proyecto Apps Script existente, añadir las rutas en `Code.gs` `doPost` y configurar `FINANCE_API_TOKEN` en Propiedades del Script).
- Implementar puerto `IOrderSyncAdapter`, adaptador `AppsScriptOrderSyncAdapter` (`POST` `text/plain;charset=utf-8` mapeando las 12 columnas de `Pedidos` y 6 de `Detalle_Pedidos`) y caso de uso `syncOrdersFromSheet` (idempotente por `externalId` y con soporte opcional *write-back*).
- Construir `OrdersPage` (barra superior con `↻ Sincronizar` y estado de última sync, resumen de pendientes/cartera, filtros y tarjetas con acción primaria `+ Registrar Pago`), `OrderFormPage` (ítems, envío, descuento, fechas, franja, método de entrega y grupo) y `OrderDetailPage` (stepper `Pendiente → En preparación → Entregado`, tarjeta de resumen Nivel 3, historial de abonos con captura opcional comprimida mediante `CanvasImageCompressor` y lista de gastos directos vinculados).
- Añadir sección `Conexión Google Sheets (Pedidos Web)` en `ManagementPage → Configuración` (`<APPS_SCRIPT_WEB_APP_URL>`, `<FINANCE_API_TOKEN>` y `Probar conexión`) y selector opcional `Vincular a Pedido` dentro de `ManualExpensePage` y Paso 3 de `ScanReceiptPage`.
- **Criterio de salida:** Tests unitarios de `order-balance.ts` (anticipos múltiples, sobrepago, reembolso, cancelación), tests de `AppsScriptOrderSyncAdapter` y `syncOrdersFromSheet` (idempotencia, token inválido, mapeo 12+6 columnas y fallback offline), integración Dexie y flujo móvil completo de crear/sincronizar pedido + abono + entrega.

---

### Fase 5 — Tableros Estadísticos (`RF-05`), Presupuestos (`RF-06`) y Cruce P&L (`RF-20`)
**Objetivo:** Convertir gastos y pedidos en decisiones claras de rentabilidad y control.
- Implementar `analytics-calculator.ts` (gastos por periodo/categoría/grupo) y `pnl-calculator.ts` (Ingresos Cobrados, Ventas, Cartera por Cobrar, Gastos Operativos excluyendo `personal` por defecto, Ganancia/Pérdida de Caja, Resultado Proyectado, Margen % y rentabilidad directa por pedido sin doble conteo).
- Construir `DashboardPage` con dos sub-pestañas (`Análisis de Gastos` | `Ganancias y Pérdidas P&L`), tarjetas KPI (`tabular-nums`) y gráficas Recharts tematizadas al Dark Mode de [design.md](../design.md) (`CategoryBreakdownChart`, `TrendChart`, `GroupBudgetBars`, `PnlComparisonChart`).
- Implementar CRUD de `Budget` y barras de progreso con umbrales semánticos (`< 75%` verde, `75%–99%` ámbar, `≥ 100%` rojo).
- **Criterio de salida:** Pruebas unitarias 100% en `analytics-calculator.ts` y `pnl-calculator.ts` (casos de ganancia, pérdida, exclusión de gastos personales y gasto directo por pedido) y verificación responsive de gráficas en `375px` y `1280px`.

---

### Fase 6 — División de Factura (`RF-07`), Exportación/Respaldo (`RF-10`) y Pulido Final
**Objetivo:** Completar las herramientas avanzadas de control y asegurar durabilidad de datos sin backend.
- Activar UI de división de factura (*Split*) tanto en `ManualExpensePage` como en el Paso 3 de `ScanReceiptPage`, bloqueando el guardado mientras `∑ asignaciones !== total`.
- Implementar `CsvExporter` (UTF-8 con BOM: `movimientos.csv`, `pedidos.csv`, `pagos-pedidos.csv` y `resumen-ganancias-perdidas.csv`) y `JsonBackupService` (exportar e importar todo IndexedDB incluyendo `orders` y `orderPayments` con validación Zod y opción con/sin imágenes).
- Implementar `RecurringTemplate` (`RF-11`) para gastos fijos en 1 toque.
- Auditoría final: checklist WCAG AA/AAA, objetivos táctiles `≥ 44px`, funcionamiento 100% offline como PWA y limpieza de estados vacíos.
- **Criterio de salida:** Ciclo completo `Exportar JSON → Borrar base local → Restaurar JSON` validado por test de integración; 0 errores de TypeScript (`tsc --noEmit`) y suite de pruebas en verde.

---

## 3. Matriz de Trazabilidad (`RF → Fase → Módulos → Verificación`)

| Requisito | Fase | Módulos Principales | Cómo se Verifica |
| :--- | :---: | :--- | :--- |
| **RF-01** Foto factura + OCR | 3 | `ScanReceiptPage`, `CanvasImageCompressor`, `GeminiVisionExtractor`, `TesseractOfflineExtractor` | Test parser + test stepper + prueba manual con foto en móvil |
| **RF-02** Registro manual | 2 | `ManualExpensePage`, `createExpense` | Test de componente + flujo completo en `< 15s` |
| **RF-03** Categorías | 1 | `DexieCategoryRepository`, `ManagementPage` | Test CRUD + archivado preservando historial |
| **RF-04** Grupos (`groupKind`) | 1 | `DexieGroupRepository`, `ManagementPage` | Test CRUD + filtrado en `Home`/`Dashboard`/`P&L` |
| **RF-05** Tablero de gastos | 5 | `analytics-calculator.ts`, `DashboardPage`, `charts/` | Tests unitarios de agregación + inspección visual móvil/PC |
| **RF-06** Presupuestos y alertas | 5 | `Budget`, `GroupBudgetBars`, `ManagementPage` | Tests de umbrales (`<75%`, `75–99%`, `≥100%`) |
| **RF-07** División (*Split*) | 6 | `split-validator.ts`, componente `SplitEditor` | Tests de suma exacta + no doble conteo en tableros |
| **RF-08** Métodos de pago | 2 | `Expense.paymentMethod`, filtros en `MovementsPage` | Test filtro por método de pago |
| **RF-09** Búsqueda y visor | 2 | `MovementsPage`, `ExpenseDetailPage` (`PaperCard` Nivel 3) | Test de búsqueda + apertura de factura comprimida |
| **RF-10** CSV y Respaldo JSON | 6 | `CsvExporter`, `JsonBackupService` | Test integración round-trip (`export → wipe → import`) |
| **RF-11** Gastos recurrentes | 6 | `RecurringTemplate`, `HomePage` | Test creación de gasto desde plantilla y avance de fecha |
| **RF-12** Detector duplicados | 2 | `duplicate-detector.ts` | Tests unitarios con coincidencia de monto/comercio/±1 día |
| **RF-18** Pedidos | 4 | `OrdersPage`, `OrderFormPage`, `OrderDetailPage`, `DexieOrderRepository` | Test CRUD + stepper de estado + exclusión de cancelados |
| **RF-19** Pagos y abonos | 4 | `order-balance.ts`, `registerOrderPayment`, `CanvasImageCompressor` | Tests de abonos parciales, saldo pendiente y reembolsos |
| **RF-20** Cruce P&L | 5 | `pnl-calculator.ts`, `PnlComparisonChart`, `DashboardPage` (sub-tab P&L) | Tests de ganancia/pérdida, cartera, exclusión personal y margen por pedido |
| **RF-21** Sync Google Sheets | 4 | `AppsScriptOrderSyncAdapter`, `syncOrdersFromSheet`, `FinanceSyncService.gs`, `OrdersPage` | Tests de idempotencia por `externalId`, token inválido, mapeo 12+6 cols, offline y write-back `'Cancelado'` |

---

## 4. Notas Operativas del Entorno Local (Detectado en Workspace)

Durante la inspección inicial de esta máquina Windows:
- **Node.js:** `v24.19.0` instalado.
- **Git:** `2.55.0` instalado.
- **PowerShell:** La política de ejecución actual restringe `npm.ps1` (*ExecutionPolicy*). Por lo tanto, al ejecutar comandos desde PowerShell durante la Fase 0 en adelante, utilizar **`npm.cmd`** (por ejemplo `npm.cmd create vite@latest`, `npm.cmd install`, `npm.cmd run dev`, `npm.cmd run test`) o ejecutar vía `cmd /c npm ...`.
