# 04 — Modelo de Datos y Contratos (Data Model Spec)

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `04-data-model.md` · **Estado:** `Listo para revisión`

---

## 1. Diagrama Entidad-Relación

```mermaid
erDiagram
    EXPENSE_GROUP ||--o{ EXPENSE_ALLOCATION : "agrupa"
    EXPENSE_GROUP ||--o{ BUDGET : "tiene_limite"
    EXPENSE_GROUP ||--o{ ORDER : "agrupa_pedidos"
    CATEGORY ||--o{ EXPENSE_ALLOCATION : "clasifica"
    CATEGORY ||--o{ BUDGET : "tiene_limite"
    EXPENSE ||--|{ EXPENSE_ALLOCATION : "se_distribuye_en"
    EXPENSE ||--o| RECEIPT_ATTACHMENT : "adjunta"
    ORDER ||--o{ ORDER_PAYMENT : "recibe_pagos"
    ORDER ||--o{ EXPENSE_ALLOCATION : "vincula_gastos_directos"
    ORDER_PAYMENT ||--o| RECEIPT_ATTACHMENT : "adjunta_comprobante"
    EXPENSE_GROUP ||--o{ RECURRING_TEMPLATE : "programa"
    CATEGORY ||--o{ RECURRING_TEMPLATE : "clasifica"

    EXPENSE_GROUP {
        string id PK
        string name
        string slug
        string groupKind
        string color
        string icon
        string defaultCurrency
        boolean isArchived
        string createdAt
    }

    CATEGORY {
        string id PK
        string name
        string slug
        string scope
        string color
        string icon
        number sortOrder
        boolean isArchived
    }

    EXPENSE {
        string id PK
        number totalAmountMinor
        string currency
        string occurredOn
        string merchant
        string note
        string paymentMethod
        string source
        string receiptId FK
        string_array tags
        string createdAt
        string updatedAt
    }

    EXPENSE_ALLOCATION {
        string id PK
        string expenseId FK
        string groupId FK
        string categoryId FK
        string orderId FK
        number amountMinor
    }

    ORDER {
        string id PK
        string externalId
        string origin
        string orderNumber
        string customerName
        string customerPhone
        string groupId FK
        string orderedOn
        string deliveryOn
        string deliverySlot
        string deliveryMethod
        string status
        number totalAmountMinor
        string currency
        string createdAt
    }

    ORDER_PAYMENT {
        string id PK
        string orderId FK
        number amountMinor
        string currency
        string paidOn
        string paymentMethod
        string status
        string receiptId FK
        string createdAt
    }

    RECEIPT_ATTACHMENT {
        string id PK
        string mimeType
        number sizeBytes
        number width
        number height
        blob imageBlob
        string rawOcrText
        string ocrEngine
        string createdAt
    }

    BUDGET {
        string id PK
        string targetType
        string targetId
        string periodType
        number limitAmountMinor
        number warnThresholdPct
        boolean isActive
    }

    RECURRING_TEMPLATE {
        string id PK
        string title
        number amountMinor
        string groupId FK
        string categoryId FK
        string paymentMethod
        string frequency
        number dayOfMonth
        string nextDueOn
    }
```

---

## 2. Definición de Entidades en TypeScript

> **Convención clave:** Las fechas contables de compra usan `YYYY-MM-DD` (`occurredOn`) para evitar desfases por zona horaria en filtros diarios/mensuales. Los timestamps de auditoría (`createdAt`, `updatedAt`) usan ISO-8601 UTC.

```ts
export type CurrencyCode = 'COP' | 'USD' | 'MXN' | 'EUR';

export type GroupKind = 'personal' | 'business' | 'event';

export type CategoryScope = 'personal' | 'business' | 'both';

export type OrderStatus = 'pending' | 'in_progress' | 'delivered' | 'cancelled';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'overpaid';

export type OrderPaymentRecordStatus = 'confirmed' | 'refunded';

export type PaymentMethod =
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'transfer'
  | 'other';

export type ExpenseSource = 'manual' | 'ocr_gemini' | 'ocr_tesseract' | 'recurring';

export interface ExpenseGroup {
  id: string;
  name: string;                  // Ej: "Gastos Personales", "Gastos Emprendimiento", "Gastos Navidad"
  groupKind: GroupKind;          // 'personal' | 'business' | 'event' (P&L incluye 'business' por defecto)
  description?: string;
  color: string;                 // Hex para badge/gráfica
  icon: string;                  // Nombre de ícono Lucide
  startsOn?: string;             // YYYY-MM-DD opcional (ej. temporada navideña)
  endsOn?: string;               // YYYY-MM-DD opcional
  isDefault?: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;                  // Ej: "Restaurante", "Medicamentos", "Recreación"
  slug: string;
  scope: CategoryScope;          // 'personal' | 'business' | 'both'
  color: string;
  icon: string;
  sortOrder: number;
  isSystem: boolean;             // Pre-cargada o creada por el usuario
  isArchived: boolean;
  createdAt: string;
}

export interface ExpenseAllocation {
  id: string;
  expenseId: string;
  groupId: string;
  categoryId: string;
  orderId?: string;              // Vínculo opcional a un pedido para margen directo (RF-20)
  amountMinor: number;           // Entero > 0. Suma de allocations === Expense.totalAmountMinor
  memo?: string;                 // Ej: "Harina y chocolate (emprendimiento)"
}

export interface ExpenseItemLine {
  description: string;
  quantity?: number;
  unitPriceMinor?: number;
  totalPriceMinor: number;
}

export interface Expense {
  id: string;
  totalAmountMinor: number;      // Entero > 0 en moneda del gasto
  taxAmountMinor?: number;       // IVA / impoconsumo opcional
  currency: CurrencyCode;
  exchangeRateToBase?: number;   // Opcional (RF-15)
  baseAmountMinor: number;       // Monto convertido a moneda principal del usuario
  occurredOn: string;            // YYYY-MM-DD
  merchant: string;              // Nombre del comercio o descripción corta
  note?: string;
  paymentMethod: PaymentMethod;
  source: ExpenseSource;
  receiptId?: string;            // Referencia a ReceiptAttachment
  items?: ExpenseItemLine[];     // Líneas extraídas de la factura (opcional)
  tags: string[];                // Ej: ["deducible", "navidad"]
  allocations: ExpenseAllocation[];
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptAttachment {
  id: string;
  mimeType: 'image/webp' | 'image/jpeg';
  sizeBytes: number;
  width: number;
  height: number;
  imageBlob: Blob;               // Foto comprimida (objetivo <= 350 KB)
  rawOcrText?: string;
  ocrEngine: 'gemini' | 'tesseract' | 'none';
  createdAt: string;
}

export interface Budget {
  id: string;
  name: string;
  targetType: 'group' | 'category';
  targetId: string;              // groupId o categoryId
  periodType: 'monthly' | 'custom_range';
  startsOn?: string;
  endsOn?: string;
  limitAmountMinor: number;      // Entero > 0
  warnThresholdPct: number;      // Por defecto 75
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringTemplate {
  id: string;
  title: string;
  amountMinor: number;
  currency: CurrencyCode;
  groupId: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  merchant: string;
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'yearly';
  nextDueOn: string;             // YYYY-MM-DD
  isActive: boolean;
}

export interface OrderItem {
  description: string;
  quantity: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
}

export interface Order {
  id: string;
  externalId?: string;           // Llave natural de Sheets, ej: "QG-20261212-A1B2C3D4"
  origin: 'web_sheet' | 'manual';
  orderNumber: string;           // Secuencia legible o externalId
  customerName: string;
  customerPhone?: string;
  groupId: string;               // Por defecto Gastos Emprendimiento o campaña (ej. Navidad)
  items: OrderItem[];
  subtotalMinor: number;
  deliveryFeeMinor: number;
  discountMinor: number;
  totalAmountMinor: number;      // subtotal + deliveryFee - discount (> 0)
  currency: CurrencyCode;
  orderedOn: string;             // YYYY-MM-DD
  deliveryOn?: string;           // YYYY-MM-DD
  deliverySlot?: 'Mañana' | 'Tarde';
  deliveryMethod?: 'Domicilio' | 'Recoger en Envigado';
  deliveryAddress?: string;
  externalTaskUrl?: string;
  externalStatusRaw?: string;
  lastSyncedAt?: string;
  status: OrderStatus;           // 'pending' | 'in_progress' | 'delivered' | 'cancelled'
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderPayment {
  id: string;
  orderId: string;
  amountMinor: number;           // Entero > 0
  currency: CurrencyCode;
  paidOn: string;                // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  status: OrderPaymentRecordStatus; // 'confirmed' | 'refunded'
  reference?: string;            // Referencia bancaria / Nequi / Daviplata
  note?: string;
  receiptId?: string;            // Comprobante de transferencia comprimido opcional
  createdAt: string;
}

export interface OrderProfitability {
  orderId: string;
  totalAmountMinor: number;
  paidConfirmedMinor: number;
  balanceDueMinor: number;
  paymentStatus: PaymentStatus;
  directExpensesMinor: number;   // Suma de ExpenseAllocation donde allocation.orderId === orderId
  directMarginMinor: number;     // paidConfirmedMinor - directExpensesMinor
}

export interface PnlSummary {
  periodStart: string;           // YYYY-MM-DD
  periodEnd: string;             // YYYY-MM-DD
  includedGroupIds: string[];
  collectedRevenueMinor: number; // Suma de OrderPayment confirmados en el periodo
  billedSalesMinor: number;      // Suma de Order.totalAmountMinor (status !== 'cancelled') en el periodo
  accountsReceivableMinor: number; // Cartera pendiente de pedidos activos
  totalExpensesMinor: number;    // Suma de ExpenseAllocation de los grupos incluidos
  cashNetProfitMinor: number;    // collectedRevenueMinor - totalExpensesMinor
  projectedNetProfitMinor: number; // billedSalesMinor - totalExpensesMinor
  cashMarginPct: number | null;  // null si collectedRevenueMinor === 0
}

export interface AppSettings {
  id: 'singleton';
  baseCurrency: CurrencyCode;    // Por defecto 'COP'
  defaultGroupId: string;
  ocrProvider: 'gemini' | 'tesseract' | 'manual_only';
  geminiApiKey?: string;         // Opcional, guardada solo localmente
  geminiProxyUrl?: string;       // Opcional si se usa proxy serverless
  sheetsWebAppUrl?: string;      // URL de despliegue (<APPS_SCRIPT_WEB_APP_URL>)
  sheetsApiToken?: string;       // Token secreto (<FINANCE_API_TOKEN>), guardado localmente
  sheetsWriteBackEnabled: boolean;
  lastOrdersSyncAt?: string;
  lastBackupAt?: string;
}
```

---

## 2.1 Mapeo Exacto con Google Sheets de *Qué Gusto Repostería* (`RF-21`)

La integración se conecta sin modificar la estructura actual usada por el sitio web de pedidos (`OrderRepository.gs` y `CapacityRepository.gs`):

### Hoja `Pedidos` (Columnas 1–12 existentes)
| Col | Campo en Google Sheets | Campo en `Order` (App) | Notas de Mapeo |
| :---: | :--- | :--- | :--- |
| **1** | `orderId` (`QG-YYYYMMDD-XXXXXXXX`) | `externalId` y `orderNumber` | Llave única idempotente para evitar duplicados. |
| **2** | `fechaRegistro` | `orderedOn` (`YYYY-MM-DD`) | Normalizada a zona `America/Bogota`. |
| **3** | `nombreCliente` | `customerName` | Texto obligatorio. |
| **4** | `whatsapp` | `customerPhone` | Contacto del cliente. |
| **5** | `fechaEntrega` | `deliveryOn` (`YYYY-MM-DD`) | Usada para alertas de entrega/cartera. |
| **6** | `franja` | `deliverySlot` | `'Mañana' | 'Tarde'`. |
| **7** | `observaciones` | `notes` | Notas del cliente en el checkout web. |
| **8** | `total` | `totalAmountMinor` | En `COP` entero (validado `> 0`). |
| **9** | `estado` | `externalStatusRaw` → `status` / pago | Ver tabla de mapeo de estados abajo. |
| **10** | `taskUrl` | `externalTaskUrl` | Enlace a Google Tasks generado por automatización web. |
| **11** | `Método de entrega` | `deliveryMethod` | `'Domicilio' | 'Recoger en Envigado'`. |
| **12** | `Dirección de entrega` | `deliveryAddress` | Presente cuando es domicilio. |

### Hoja `Detalle_Pedidos` (Columnas 1–6 existentes)
| Col | Campo en Google Sheets | Campo en `OrderItem` (App) |
| :---: | :--- | :--- |
| **1** | `detailId` (`orderId-N`) | Referencia de línea |
| **2** | `orderId` | Vinculación por `externalId` |
| **3** | `idProducto` | `productId` (referencia) |
| **4** | `nombre` | `description` |
| **5** | `cantidad` | `quantity` |
| **6** | `subtotal` | `totalPriceMinor` (y `unitPriceMinor = subtotal / cantidad`) |

### Hoja Opcional `Pagos_Pedidos` (Columnas 1–8 para respaldo/write-back)
`paymentId` | `orderId` | `paidOn` | `amountMinor` | `paymentMethod` | `status` | `reference` | `note`

### Mapeo de Estados (`Pedidos.estado` ↔ App) y Regla de Cupos
| Valor en Sheet (`Pedidos` Col 9) | Estado Operativo (`OrderStatus`) | Impacto en `CapacityRepository.gs` |
| :--- | :--- | :--- |
| `Pendiente Pago` / `Revisar detalle` | `pending` | Ocupa cupo diario (`status !== 'cancelado'`). |
| `Abonado` / `Pagado` | `pending` o `in_progress` (según avance) | Ocupa cupo diario. |
| `En preparación` | `in_progress` | Ocupa cupo diario. |
| `Entregado` | `delivered` | Ocupa cupo diario. |
| **`Cancelado`** (case-insensitive) | `cancelled` | **Libera cupo diario automáticamente** en la tienda web. |

---

## 3. Reglas de Integridad y Negocio

1. **Invariante de Asignaciones (`RF-07`):**
   - Todo `Expense` debe tener al menos `1` elemento en `allocations`.
   - Para un gasto simple (sin división), existe `1` sola `ExpenseAllocation` con `amountMinor === expense.totalAmountMinor`.
   - Para un gasto dividido (*Split*), la suma de `allocations[i].amountMinor` debe ser **estrictamente igual** a `expense.totalAmountMinor` (`∑ amountMinor === totalAmountMinor`), y cada asignación debe tener `amountMinor > 0`.
2. **Consultas de Tablero Sin Doble Conteo:**
   - Cuando se filtra globalmente, el total es `∑ expense.baseAmountMinor`.
   - Cuando se filtra por un `groupId` o `categoryId`, se suman únicamente las porciones `allocation.amountMinor` (prorrateadas a moneda base) que correspondan a ese grupo o categoría.
3. **Preservación Histórica al Archivar:**
   - Nunca se hace borrado físico en cascada de un `ExpenseGroup` o `Category` que tenga gastos asociados. Se marca `isArchived = true` para ocultarlo de nuevos registros manteniendo intactas las estadísticas históricas.
4. **Detección de Duplicados (`RF-12`):**
   - Antes de crear un nuevo gasto, se consulta si existe un gasto con `occurredOn` en `±1 día`, `totalAmountMinor === candidato.totalAmountMinor` y similitud de comercio normalizado (`lowercase`, sin tildes). Si coincide, se muestra advertencia no bloqueante.
5. **Integridad de Pedidos, Abonos y P&L (`RF-18`, `RF-19`, `RF-20`):**
   - `paidConfirmedMinor = ∑ OrderPayment.amountMinor` donde `status === 'confirmed'`.
   - `balanceDueMinor = max(0, order.totalAmountMinor - paidConfirmedMinor)`.
   - `paymentStatus` se deriva en tiempo real: `unpaid` (`0`), `partial` (`0 < cobrado < total`), `paid` (`cobrado === total`), `overpaid` (`cobrado > total`).
   - Los pedidos con `status === 'cancelled'` se excluyen de `billedSalesMinor` y de `accountsReceivableMinor`; si tenían abonos previos, la UI exige decidir si se marcan como `refunded` o se conservan como saldo histórico.
   - **Cero doble conteo en P&L:** los gastos vinculados a un pedido (`allocation.orderId`) se usan para calcular el margen directo de ese pedido (`OrderProfitability`), pero en el P&L global del periodo se cuentan una sola vez dentro de `totalExpensesMinor` del grupo correspondiente.
   - **Aislamiento de finanzas personales:** el cálculo P&L por defecto solo incluye grupos con `groupKind === 'business'` (y opcionalmente `'event'`), dejando fuera `groupKind === 'personal'`.

---

## 4. Contrato de Extracción de Facturas (`ReceiptExtractionResult`)

```ts
export type FieldConfidence = 'high' | 'medium' | 'low';

export interface ReceiptExtractionResult {
  engine: 'gemini' | 'tesseract' | 'manual_fallback';
  overallConfidence: FieldConfidence;
  merchant?: { value: string; confidence: FieldConfidence };
  occurredOn?: { value: string; confidence: FieldConfidence }; // YYYY-MM-DD
  totalAmountMinor?: { value: number; confidence: FieldConfidence };
  taxAmountMinor?: { value: number; confidence: FieldConfidence };
  currency?: { value: CurrencyCode; confidence: FieldConfidence };
  suggestedCategorySlug?: { value: string; confidence: FieldConfidence };
  items: ExpenseItemLine[];
  rawText?: string;
  errorMessage?: string;
}
```

- **Semántica visual en Paso 2 (`P4`):**
  - `high` → insignia verde `#10B981` (`Verificado`).
  - `medium` / `low` → insignia ámbar `#F59E0B` (`Revisar`).
  - Campo ausente → borde sutil y foco listo para entrada rápida.

---

## 5. Esquema de Almacenamiento Local (Dexie / IndexedDB v1)

```ts
db.version(1).stores({
  groups: 'id, groupKind, isArchived, isDefault, name',
  categories: 'id, slug, scope, isArchived, sortOrder',
  expenses: 'id, occurredOn, paymentMethod, receiptId, createdAt, *tags',
  allocations: 'id, expenseId, groupId, categoryId, orderId, [groupId+categoryId]',
  orders: 'id, externalId, origin, groupId, status, orderedOn, deliveryOn, customerName, createdAt',
  orderPayments: 'id, orderId, paidOn, paymentMethod, status, receiptId',
  receipts: 'id, createdAt',
  budgets: 'id, targetType, targetId, isActive',
  recurringTemplates: 'id, nextDueOn, isActive',
  settings: 'id'
});
```

> **Nota de diseño de índices:** Separar `allocations` como tabla indexada (con `orderId` y `[groupId+categoryId]`) e indexar `orders` y `orderPayments` permite recalcular tableros de gastos, cartera por cobrar y cruces P&L en pocos milisegundos incluso con miles de registros.

---

## 6. Datos Semilla Iniciales (Seed Catalog)

### 6.1 Grupos Iniciales (`RF-04`)
| Nombre | `groupKind` | Color | Descripción |
| :--- | :---: | :--- | :--- |
| **Gastos Personales** | `personal` | `#38BDF8` | Vida diaria, hogar, salud y entretenimiento personal (excluido de P&L por defecto). |
| **Gastos Emprendimiento** | `business` | `#10B981` | Insumos, empaques, envíos, pedidos y operación del negocio (incluido en P&L por defecto). |
| **Gastos Navidad** | `event` | `#F59E0B` | Regalos, cenas, pedidos y compras especiales de temporada (incluible en P&L por filtro). |

### 6.2 Categorías Iniciales (`RF-03`)
| Categoría | Slug | Ámbito | Color |
| :--- | :--- | :--- | :--- |
| **Restaurante** | `restaurante` | `personal` | `#F59E0B` |
| **Medicamentos** | `medicamentos` | `personal` | `#EF4444` |
| **Recreación** | `recreacion` | `personal` | `#A855F7` |
| **Mercado / Hogar** | `mercado-hogar` | `both` | `#38BDF8` |
| **Transporte** | `transporte` | `both` | `#06B6D4` |
| **Servicios Públicos** | `servicios` | `both` | `#64748B` |
| **Insumos / Materia Prima** | `insumos` | `business` | `#10B981` |
| **Empaques y Desechables** | `empaques` | `business` | `#14B8A6` |
| **Envíos y Domicilios** | `envios` | `business` | `#0EA5E9` |
| **Marketing y Publicidad** | `marketing` | `business` | `#EC4899` |
| **Otros** | `otros` | `both` | `#94A3B8` |

---

## 7. Formatos de Exportación y Respaldo (`RF-10`)

### 7.1 Columnas de Exportación CSV (UTF-8 con BOM)
- **`movimientos.csv`** (una fila por cada `ExpenseAllocation`):
  `fecha,comercio,grupo,categoria,monto_asignado,moneda,total_factura,iva,metodo_pago,pedido_vinculado,etiquetas,nota,tiene_factura,origen`
- **`pedidos.csv`**:
  `numero_pedido,fecha_pedido,fecha_entrega,cliente,grupo,estado_pedido,estado_pago,total_pedido,total_cobrado,saldo_pendiente,moneda,notas`
- **`pagos-pedidos.csv`**:
  `fecha_pago,numero_pedido,cliente,monto_pago,moneda,metodo_pago,estado_pago,referencia,tiene_comprobante`
- **`resumen-ganancias-perdidas.csv`**:
  `periodo,grupos_incluidos,ingresos_cobrados,ventas_totales,cartera_por_cobrar,gastos_operativos,ganancia_perdida_caja,margen_caja_pct,resultado_proyectado`

### 7.2 Esquema de Respaldo Completo JSON
```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-12-12T15:10:00.000Z",
  "app": "control-gastos-personal-emprendimiento",
  "includeReceipts": true,
  "data": {
    "settings": {},
    "groups": [],
    "categories": [],
    "budgets": [],
    "recurringTemplates": [],
    "expenses": [],
    "orders": [],
    "orderPayments": [],
    "receipts": []
  }
}
```
- Al exportar `receipts`, los `Blob` se codifican en Base64 (`dataUrl`) con opción de desmarcar *"Incluir imágenes"* si se desea un respaldo liviano en texto plano.
- Al restaurar, se valida el JSON completo con **Zod** antes de tocar la base local y se pide confirmación explícita (`P2`).
