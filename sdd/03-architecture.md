# 03 — Arquitectura del Sistema (Architecture Spec)

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `03-architecture.md` · **Estado:** `Listo para revisión`  
> **Restricción clave:** Uso personal, **sin requerir un backend robusto** inicialmente, pero con separación limpia de capas para evolucionar sin reescrituras.

---

## 1. Resumen del Stack Tecnológico Recomendado

| Capa | Tecnología | Justificación |
| :--- | :--- | :--- |
| **UI / Framework** | **React 19 + TypeScript (strict) + Vite** | Ecosistema maduro, compilación rápida, tipado estricto y cero dependencia de servidor. |
| **Estilos** | **Tailwind CSS v4 + CSS Custom Properties** | Implementación directa de los tokens de [design.md](../design.md) (`--bg-main`, `--brand-accent`, etc.) con utilidades mobile-first. |
| **PWA / Offline** | **`vite-plugin-pwa` (Workbox)** | Instalable en móvil (Android/iOS), caché de assets estáticos y uso 100% offline. |
| **Persistencia Local** | **IndexedDB vía `Dexie.js` + `dexie-react-hooks`** | Almacena miles de transacciones y blobs de fotos comprimidas localmente con consultas indexadas reactivas. |
| **Estado de UI** | **Zustand** | Manejo liviano de filtros globales de tablero, preferencias de sesión y estado del stepper OCR. |
| **Validación** | **Zod** | Validación estricta de formularios, esquemas de respaldo JSON y respuestas de extracción OCR/IA. |
| **Gráficas** | **Recharts** | Gráficas responsive (barras, líneas, donut) fácilmente estilizables en Dark Mode con tooltips accesibles. |
| **Extracción de Facturas** | **Puerto `IReceiptExtractor` (Estrategia Dual)** | 1) **Gemini Vision API** (JSON estructurado, alta precisión en tirillas térmicas) y 2) **Tesseract.js WASM** (100% offline en navegador como fallback). |
| **Testing** | **Vitest + React Testing Library + fake-indexeddb** | Pruebas unitarias rápidas del dominio, casos de uso, parsers OCR y persistencia local. |

---

## 2. Decisiones Arquitectónicas (ADRs)

### ADR-01: Arquitectura *Local-First PWA* sin Backend Propio
- **Contexto:** El usuario busca control personal y del emprendimiento sin montar ni mantener servidores, bases de datos remotas ni autenticación compleja.
- **Decisión:** Construir una SPA/PWA estática hospedable gratuitamente (GitHub Pages, Cloudflare Pages o Vercel Static) con **IndexedDB** como fuente de verdad local.
- **Consecuencias:** Latencia `0ms` en consultas, costo de infraestructura `$0`, privacidad total y soporte offline. Exige incluir exportación CSV y respaldo/restauración JSON (`RF-10`) como salvaguarda ante pérdida o cambio de teléfono.

### ADR-02: Patrón Puertos y Adaptadores (*Clean Frontend*)
- **Contexto:** Aunque hoy todo es local, en el futuro podría añadirse sincronización en la nube (`RF-16`) o cambiar de motor OCR.
- **Decisión:** Separar el código en 4 capas (`domain`, `application`, `infrastructure`, `presentation`). La capa de dominio define interfaces (`IExpenseRepository`, `IReceiptExtractor`, `IImageCompressor`), y la infraestructura las implementa.
- **Consecuencias:** Cambiar Dexie por Supabase o cambiar el proveedor de OCR requiere añadir un nuevo adaptador sin tocar reglas de negocio ni pantallas.

### ADR-03: Estrategia Dual para Lectura de Facturas (`IReceiptExtractor`)
- **Contexto:** Las facturas reales (tirillas térmicas arrugadas, papel térmico desvanecido, IVA discriminado) son difíciles para un OCR tradicional puro en móvil, mientras que un LLM multimodal logra alta precisión, pero requiere conexión y una API key.
- **Decisión:** Implementar dos adaptadores detrás de la misma interfaz `IReceiptExtractor`:
  1. **`GeminiVisionExtractor` (Recomendado cuando hay red):** envía la imagen comprimida a Gemini con *Structured Outputs* (JSON Schema estricto) para extraer comercio, fecha, total, IVA, ítems y categoría sugerida. La API Key personal se configura en `Gestión → Configuración` (o mediante un micro-proxy serverless gratuito opcional si se desea evitar exponer la key en cliente).
  2. **`TesseractOfflineExtractor` (Fallback sin conexión / sin API Key):** ejecuta Tesseract.js en Web Worker dentro del navegador + parser heurístico con expresiones regulares para detectar totales, fechas e IVA.
  3. **Fallback garantizado:** si ambos fallan o el usuario lo prefiere, la foto queda adjunta y el formulario pasa directo a edición manual.

### ADR-04: Compresión de Comprobantes en Cliente (`≤ 350 KB`)
- **Contexto:** Las fotos de cámaras móviles modernas pesan `3–8 MB`, lo que agotaría la cuota del navegador rápidamente.
- **Decisión:** Redimensionar mediante `<canvas>` / `OffscreenCanvas` (máximo `1400px` en lado mayor) y comprimir a `WebP` (o `JPEG` fallback) calidad `0.78`, logrando archivos típicos de `120–300 KB` aún legibles para revisar totales e ítems.

### ADR-05: Aritmética Monetaria en Enteros (`amountMinor`)
- **Contexto:** JavaScript presenta imprecisiones en punto flotante (`0.1 + 0.2 !== 0.3`), críticas al dividir facturas (`RF-07`) o sumar presupuestos (`RF-06`).
- **Decisión:** Todo monto en `domain` y `application` se representa como entero en unidad menor (centavos o pesos enteros según configuración de la divisa) acompañado de utilidades puras de formateo y prorrateo exacto.

### ADR-06: Integración Híbrida con Google Sheets vía Apps Script Protegido (Sin Romper la Web Actual)
- **Contexto:** El sitio web de *Qué Gusto Repostería* ya registra pedidos en un Google Sheets (hojas `Pedidos` y `Detalle_Pedidos`) mediante Google Apps Script. No se desea reescribir ni interrumpir la tienda web actual.
- **Decisión:**
  1. Mantener intactas las hojas `Pedidos` (cols `1–12`), `Detalle_Pedidos` (cols `1–6`), `Productos` y `Capacidad_Logística`.
  2. Extender el proyecto Apps Script existente añadiendo un servicio dedicado (`FinanceSyncService.gs`) y enrutando en `Code.gs` (`doPost`) acciones privadas: `listarPedidosFinanzas`, `actualizarEstadoPedido` y `registrarPagoPedido` (opcional en hoja `Pagos_Pedidos`).
  3. Proteger todas las acciones privadas mediante un token secreto (`FINANCE_API_TOKEN`) almacenado en `PropertiesService.getScriptProperties()` del Apps Script y enviado en el **cuerpo JSON** (nunca en query params de la URL).
  4. Enviar peticiones desde el navegador usando `POST` con `Content-Type: text/plain;charset=utf-8` para evitar errores de *CORS preflight* en Google Apps Script Web Apps.
  5. Operar con **IndexedDB como caché offline-first**: la sincronización es idempotente por `externalId` (`QG-YYYYMMDD-XXXXXXXX`) y las actualizaciones salientes (*write-back*) se encolan localmente si no hay internet.
  6. Respetar la regla crítica de `CapacityRepository.gs`: el cupo diario solo descuenta filas cuyo `Estado` (minúsculas) sea `'cancelado'`; por ello, cancelar un pedido desde la app escribe exactamente `'Cancelado'`.

---

## 3. Arquitectura por Capas

```mermaid
flowchart TD
    UI["Presentation Layer (React Views, Stepper OCR, Tableros, Design Tokens)"] --> APP["Application Layer (Casos de Uso, Validación Zod, Orquestación)"]
    APP --> DOM["Domain Layer (Entidades, Reglas de Negocio Puras, Puertos IRepository/IExtractor)"]
    INFRA_DB["Infrastructure: Dexie / IndexedDB (Repositories + Seeds)"] -.->|"implementa"| DOM
    INFRA_OCR["Infrastructure: GeminiVisionExtractor / TesseractExtractor"] -.->|"implementa"| DOM
    INFRA_IO["Infrastructure: ImageCompressor, CSV/JSON Exporter"] -.->|"implementa"| DOM
    INFRA_SYNC["Infrastructure: AppsScriptOrderSyncAdapter (Google Sheets)"] -.->|"implementa"| DOM
```

### Responsabilidades por Capa
- **`domain/`**: Entidades (`Expense`, `ExpenseGroup`, `Category`, `Budget`, `Order`, `OrderPayment`), validadores de invariantes (ej. suma de `ExpenseAllocation === totalMinor`), calculadoras puras (`order-balance.ts`, `analytics-calculator.ts`, `pnl-calculator.ts`, `duplicate-detector.ts`) e interfaces/puertos (`IOrderSyncAdapter`). Cero dependencias de React o Dexie.
- **`application/`**: Casos de uso concretos (`registerExpenseFromReceipt`, `createManualExpense`, `splitExpense`, `createOrder`, `registerOrderPayment`, `syncOrdersFromSheet`, `getOrderProfitability`, `computeDashboardStats`, `computePnlStats`, `exportBackupJson`, `importBackupJson`).
- **`infrastructure/`**: Implementaciones concretas con Dexie (`DexieExpenseRepository`, `DexieOrderRepository`), sincronización externa (`AppsScriptOrderSyncAdapter`), extracción de facturas (`GeminiVisionExtractor`, `TesseractOfflineExtractor`, `ReceiptHeuristicParser`), compresor de imágenes (`CanvasImageCompressor` compartido entre facturas de gastos y comprobantes de pago) y exportadores (`CsvExporter`, `JsonBackupService`).
- **`presentation/`**: Componentes reutilizables del design system (*Executive Cyber Command*), hooks (`useDashboardStats`, `usePnlStats`, `useReceiptScanner`), store de filtros (Zustand) y páginas mobile-first (incluyendo `OrdersPage`, `OrderDetailPage` y la sub-pestaña P&L).

---

## 4. Flujo de Secuencia: Captura y Registro de Factura (`RF-01`)

```mermaid
sequenceDiagram
    actor U as Usuario (Móvil)
    participant UI as Vista Escanear (Stepper 1-2-3)
    participant COMP as ImageCompressor
    participant EXT as IReceiptExtractor (Gemini / Tesseract)
    participant UC as UseCase: RegisterExpense
    participant DB as IndexedDB (Dexie)

    U->>UI: Selecciona o toma foto de factura
    UI->>COMP: compress(file, maxWidth=1400, maxKB=350)
    COMP-->>UI: compressedBlob (WebP/JPEG)
    UI->>EXT: extract(compressedBlob, categoriesCatalog)
    alt Extracción exitosa (Gemini o Tesseract)
        EXT-->>UI: ReceiptExtractionResult + confianza por campo
    else Sin red / error de extracción
        EXT-->>UI: Resultado vacío + estado fallback_manual
    end
    UI->>U: Paso 2: Muestra Foto vs. Datos extraídos para validar
    U->>UI: Corrige si aplica, elige Grupo/Categoría y pulsa Guardar
    UI->>UC: execute(expensePayload, compressedBlob)
    UC->>DB: Transacción atómica (guardar ReceiptAttachment + Expense)
    DB-->>UI: Confirmación OK
    UI-->>U: Actualiza Inicio y permite regresar con "← Inicio"
```

---

## 4.1 Flujo de Cruce de Ganancias y Pérdidas (P&L)

```mermaid
flowchart LR
    OP["OrderPayment (status = confirmed)"] --> PNL["pnl-calculator.ts (Dominio Puro)"]
    ORD["Order (status != cancelled)"] --> PNL
    EA["ExpenseAllocation (grupos business / event)"] --> PNL
    PNL --> RES["PnlSummary (Cobrado, Ventas, Cartera, Gastos, Ganancia/Pérdida, Margen %)"]
    EA -->|"orderId opcional"| ORD_PROF["OrderProfitability (Margen directo por pedido)"]
    OP --> ORD_PROF
```

---

## 4.2 Flujo de Sincronización con Google Sheets (`RF-21`)

```mermaid
sequenceDiagram
    actor U as Usuario (Móvil)
    participant UI as Vista Pedidos
    participant UC as UseCase: SyncOrdersFromSheet
    participant SYNC as AppsScriptOrderSyncAdapter
    participant GAS as Google Apps Script (FinanceSyncService)
    participant DB as IndexedDB (Dexie)

    U->>UI: Pulsa "↻ Sincronizar" (o abre con red)
    UI->>UC: execute(settings)
    UC->>SYNC: fetchOrders(webAppUrl, apiToken)
    SYNC->>GAS: POST text/plain { accion: listarPedidosFinanzas, token }
    alt Token válido y hoja accesible
        GAS-->>SYNC: JSON pedidos (Cols 1-12) + detalle (Cols 1-6)
        SYNC-->>UC: ExternalOrderDTO[]
        UC->>DB: Upsert idempotente por externalId (preserva abonos locales)
        DB-->>UI: Pedidos actualizados + marca lastOrdersSyncAt
    else Token inválido o sin red
        GAS-->>SYNC: Error 401 / Timeout
        UC-->>UI: Mantiene caché local IndexedDB + aviso claro al usuario
    end
```

---

## 5. Estructura de Carpetas Propuesta

```text
src/
├── app/
│   ├── App.tsx
│   ├── router.tsx                     # Rutas y preservación de query params (?group=&period=)
│   └── providers.tsx
├── domain/
│   ├── models/
│   │   ├── expense.ts                 # Expense, ExpenseAllocation, PaymentMethod
│   │   ├── group.ts                   # ExpenseGroup
│   │   ├── category.ts                # Category, CategoryScope
│   │   ├── budget.ts                  # Budget, BudgetStatus
│   │   ├── order.ts                   # Order, OrderItem, OrderPayment, PnlSummary
│   │   ├── receipt.ts                 # ReceiptAttachment, ReceiptExtractionResult
│   │   └── settings.ts                # AppSettings, RecurringTemplate
│   ├── ports/
│   │   ├── repositories.ts            # IExpenseRepository, IOrderRepository, IGroupRepository, etc.
│   │   ├── order-sync.ts              # IOrderSyncAdapter (Google Sheets / futuro BaaS)
│   │   ├── receipt-extractor.ts       # IReceiptExtractor
│   │   └── media.ts                   # IImageCompressor
│   └── services/
│       ├── money.ts                   # Aritmética entera y formateo tabular
│       ├── split-validator.ts         # Validación exacta de divisiones (RF-07)
│       ├── order-balance.ts           # Estado de pago y saldo pendiente de pedidos (RF-19)
│       ├── duplicate-detector.ts      # Heurística de duplicados (RF-12)
│       ├── analytics-calculator.ts    # Agregaciones puras para tablero de gastos (RF-05, RF-06)
│       └── pnl-calculator.ts          # Cruce Ganancias/Pérdidas y margen por pedido (RF-20)
├── application/
│   ├── expenses/                      # createExpense, updateExpense, deleteExpense, listExpenses
│   ├── orders/                        # createOrder, registerOrderPayment, syncOrdersFromSheet, getOrderProfitability
│   ├── receipts/                      # scanAndPrepareReceipt
│   ├── analytics/                     # computeDashboardStats, computePnlStats
│   ├── management/                    # manageGroups, manageCategories, manageBudgets
│   └── backup/                        # exportCsv, exportJsonBackup, restoreJsonBackup
├── infrastructure/
│   ├── persistence/
│   │   ├── dexie-db.ts                # Definición de tablas e índices v1 (incluye orders y orderPayments)
│   │   ├── seeds.ts                   # Grupos (con groupKind) y categorías iniciales
│   │   └── repositories/              # DexieExpenseRepository, DexieOrderRepository, etc.
│   ├── sync/
│   │   └── apps-script-order-sync.ts  # Adaptador POST text/plain para Apps Script + mapeo 12+6 cols
│   ├── ocr/
│   │   ├── gemini-extractor.ts        # Adaptador Gemini Vision JSON
│   │   ├── tesseract-extractor.ts     # Adaptador Tesseract.js offline
│   │   ├── heuristic-parser.ts        # Parser de montos/fechas/IVA para texto crudo
│   │   └── extractor-factory.ts       # Selección según config + estado de red
│   ├── media/
│   │   └── canvas-compressor.ts       # Compresión WebP/JPEG en cliente
│   └── export/
│       ├── csv-exporter.ts            # UTF-8 BOM compatible con Excel
│       └── json-backup.ts             # Serialización con imágenes en Base64 opcional
├── presentation/
│   ├── styles/
│   │   └── tokens.css                 # Tokens exactos de design.md
│   ├── components/
│   │   ├── ui/                        # Button, Card, Input, Chip, Modal, Stepper, PaperCard (Nivel 3)
│   │   ├── layout/                    # AppShell (BottomNav móvil + Sidebar desktop + TopBar "← Inicio")
│   │   └── charts/                    # CategoryBreakdownChart, TrendChart, GroupBudgetBars, PnlComparisonChart
│   ├── state/
│   │   └── filter-store.ts            # Filtros activos sincronizados con URL
│   └── pages/
│       ├── HomePage.tsx
│       ├── ScanReceiptPage.tsx        # Stepper 1 -> 2 -> 3
│       ├── ManualExpensePage.tsx
│       ├── OrdersPage.tsx             # Listado de pedidos y resumen de cartera
│       ├── OrderFormPage.tsx          # Crear / editar pedido
│       ├── OrderDetailPage.tsx        # Stepper estado, abonos y gastos directos (Nivel 3)
│       ├── MovementsPage.tsx
│       ├── ExpenseDetailPage.tsx      # Incluye vista Nivel 3 clara para factura e ítems
│       ├── DashboardPage.tsx          # Sub-tabs: Análisis de Gastos | Ganancias y Pérdidas P&L
│       └── ManagementPage.tsx         # Tabs: Grupos | Categorías | Presupuestos | Configuración
└── main.tsx
docs/
└── apps-script/
    └── FinanceSyncService.gs          # Código Apps Script de referencia para pegar en el Sheet
```

---

## 6. Seguridad, Privacidad y Estrategia de Pruebas

### 6.1 Privacidad y Manejo de Credenciales (si se usa Gemini API)
- La API Key del usuario se guarda únicamente en `AppSettings` local (IndexedDB) bajo su control explícito, con botón `Probar conexión` y botón `Eliminar API Key`.
- Para mayor seguridad en despliegues públicos, el adaptador permite configurar opcionalmente una URL de **micro-proxy serverless** (ej. Vercel Function / Cloudflare Worker de < 40 líneas) donde resida la key en variable de entorno, evitando exponerla en el navegador.

### 6.2 Pirámide de Pruebas
1. **Unitarias (`domain/` y `parsers/`):** 100% de cobertura en `money.ts`, `split-validator.ts`, `order-balance.ts`, `pnl-calculator.ts` (pagos parciales, reembolsos, cancelaciones, exclusión de gastos personales y margen directo por pedido), `analytics-calculator.ts`, `duplicate-detector.ts` y `heuristic-parser.ts` con tirillas reales anonimizadas.
2. **Integración (`infrastructure/persistence/`):** CRUD completo de gastos, pedidos y pagos, filtros combinados, atomicidad de `split` y ciclo `exportJsonBackup → clear → restoreJsonBackup` usando `fake-indexeddb`.
3. **Componentes y Flujos (`presentation/`):** flujo de registro manual, stepper OCR (con extractor mockeado + fallback por error), flujo de registro de pedido + abonos parciales, confirmaciones destructivas y renderizado responsive a `375×812` (móvil) y `1280×800` (escritorio).

---

## 7. Ruta de Evolución Sin Reescrituras (Cuando se Requiera Backend)
Si en el futuro se necesita sincronizar entre múltiples teléfonos o PCs (`RF-16`):
1. Mantener Dexie como caché local (*offline-first*).
2. Crear implementaciones remotas (por ejemplo, `SupabaseExpenseRepository` y Supabase Storage para facturas) respetando las mismas interfaces de `domain/ports/repositories.ts`.
3. Añadir una cola ligera de sincronización (`syncStatus: 'pending' | 'synced'`) sin alterar ni los tableros ni los formularios existentes.
