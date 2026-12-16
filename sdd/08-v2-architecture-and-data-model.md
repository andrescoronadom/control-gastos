# 08 — Arquitectura y Modelo de Datos v2

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `08-v2-architecture-and-data-model.md` · **Estado:** `Aprobado (IA v2 definida)`  
> **Extiende:** [03-architecture.md](./03-architecture.md) (`ADR-01`–`ADR-07`) y [04-data-model.md](./04-data-model.md)  
> **Base técnica vigente:** React 19 + TypeScript strict + Vite + Dexie v2 + Supabase `sync_entities` + Apps Script `FinanceSyncService`

---

## 1. Decisiones Arquitectónicas v2 (`ADR-08` a `ADR-12`)

### ADR-08: Separación Estricta entre `Income` (Ingresos Generales + Ahorro) y `OrderPayment` (Cobros de Pedidos)
- **Contexto:** La app ya calcula ingresos comerciales del emprendimiento a partir de `OrderPayment` (`RF-19`, `RF-20`) cruzados contra gastos operativos en el tablero P&L. Al añadir ingresos personales/extraordinarios (`RF-22`: sueldo, freelance, aportes, ahorros), mezclarlos en la misma tabla de `OrderPayment` contaminaría la cartera de clientes o exigiría pedidos ficticios.
- **Decisión:** Crear la entidad independiente **`Income`** (`src/domain/models/income.ts`) con tabla dedicada `incomes` en Dexie v3.
- **Reglas de agregación sin doble conteo:**
  1. **Balance del Mes (`Inicio` y `Movimientos`):**
     - Para grupos `personal` o `event`: `Ingresos(Income)` − `Gastos(ExpenseAllocation)`.
     - Para grupo `business` o `Todos`: suma `Income` del grupo + `OrderPayment` confirmados asociados al emprendimiento (para que *Balance del mes* refleje toda la caja real), mostrando explícitamente cuánto viene de *Pedidos* vs. *Otros ingresos*.
  2. **Tablero P&L del Emprendimiento (`RF-20`):** sigue usando `OrderPayment` confirmados como ingreso principal de ventas y suma únicamente `Income` cuyo `groupId` pertenezca a `includedGroupIds` y esté marcado con `includeInPnl = true` (por defecto `false` para aportes personales, `true` para ingresos extraordinarios del negocio).
  3. **Ahorro apartado:** `savedAmountMinor` vive dentro de `Income` (y opcionalmente vinculado a `savingsGoalId`), evitando duplicar un "gasto ficticio" en los reportes de egresos.

### ADR-09: Captura por Texto Natural y Voz (`WebSpeechVoiceAdapter` + Parser Determinista + IA Opcional)
- **Contexto:** El usuario quiere registrar gastos e ingresos escribiendo o hablando rápido (*"café 3500"*, *"tv 600.000 en 12 cuotas"*) sin depender de conexión ni pagar por tokens en cada entrada cotidiana, pero aprovechando IA cuando haya casos complejos.
- **Decisión:** Implementar arquitectura de dos capas detrás del puerto **`INaturalLanguageParser`**:
  1. **`WebSpeechVoiceAdapter` (`infrastructure/voice/`)**: encapsula `SpeechRecognition` / `webkitSpeechRecognition` con idioma `es-CO`, detectando disponibilidad y permisos en runtime (`RNF-10`).
  2. **`RuleBasedNaturalLanguageParser` (`domain/services/nl-entry-parser.ts`)**: 100% puro, síncrono y offline. Extrae tipo (`gasto`/`ingreso`), montos colombianos/latinos (`3500`, `45.000`, `2,5M`, `120k`), cuotas (`en N cuotas`), fechas relativas (`hoy`, `ayer`, `antier`), método de pago (`nequi/daviplata/transferencia → transfer`, `efectivo → cash`, `crédito → credit_card`, `débito → debit_card`), y empareja contra el catálogo real de `Category` y `ExpenseGroup` del usuario.
  3. **`GeminiNaturalLanguageExtractor` (`infrastructure/ocr/` o `infrastructure/nl/`)**: opcional si hay red y `geminiApiKey`/`geminiProxyUrl`, usado como mejora solo cuando el parser determinista reporta confianza baja o existen múltiples ítems en una sola frase.
- **Consecuencia:** Costo `$0` y latencia `< 5ms` en el 95% de entradas rápidas; funciona 100% offline.

### ADR-10: Extracción de Facturas y Extractos PDF 100% en Cliente (`Import()` Diferido)
- **Contexto:** Los usuarios quieren importar resúmenes de tarjeta o facturas electrónicas en PDF sin subir datos bancarios sensibles a servidores propios (`RNF-08`) ni disparar el tamaño del bundle inicial (`RNF-09`).
- **Decisión:**
  1. Usar **`pdfjs-dist`** cargado exclusivamente vía `await import('pdfjs-dist')` al entrar a la vista de importación PDF (Vite emitirá un chunk separado que no bloquea el arranque de `Inicio`).
  2. Definir el puerto **`IPdfStatementExtractor`** que devuelve:
     - `mode: 'single_receipt'` (si detecta una factura/comprobante individual → reutiliza flujo de 1 gasto) o `mode: 'statement_batch'` (si detecta múltiples líneas fecha + descripción + monto).
     - Si el texto extraído tiene `< 40` caracteres útiles (PDF escaneado como imagen), renderizar la página 1 en `<canvas>` y delegar a **`IReceiptExtractor`** (`Gemini` / `Tesseract`) ya existente.
  3. Antes de guardar un lote, ejecutar `findPotentialDuplicates()` (`RF-12`) sobre cada fila para prevenir dobles registros.

### ADR-11: Evolución Dexie `v2 → v3`, Backup JSON v2 y Sync Supabase Sin Cambios SQL
- **Contexto:** Actualmente `dexie-db.ts` está en versión 2 (`groups`, `categories`, `expenses`, `allocations`, `orders`, `orderPayments`, `receipts`, `budgets`, `recurringTemplates`, `settings`, `syncTombstones`). En Supabase ya existe la tabla polimórfica `public.sync_entities (user_id, entity_type, entity_id, payload, updated_at, deleted_at)` sin enum restrictivo en SQL (`TEXT`).
- **Decisión:**
  1. Subir `AppDatabase` a **`.version(3)`** agregando tablas `incomes` y `savingsGoals`, e índices para consultas mensuales rápidas.
  2. Extender `SyncEntityType` en [dexie-db.ts](../src/infrastructure/persistence/dexie-db.ts) con `'income'`, `'savings_goal'` y `'payment_account'` (y actualizar `cloud-sync-engine.ts` para empujar y bajar estas entidades junto con los campos nuevos de `expense`, `recurring_template` y `settings`). **No se requiere migración DDL en Postgres/Supabase.**
  3. Actualizar `JsonBackupService` (`BACKUP_SCHEMA_VERSION = 2`) aceptando tanto archivos `version: 1` (rellenando `incomes: []`, `savingsGoals: []`, `paymentAccounts: []`) como `version: 2`, manteniendo 100% de retrocompatibilidad (`RNF-11`).
  4. Almacenar `Expense.source` extendido (`'manual' | 'ocr_gemini' | 'ocr_tesseract' | 'recurring' | 'voice_nl' | 'text_nl' | 'pdf_import' | 'csv_import'`).

### ADR-12: Medios de Pago Personalizables Retrocompatibles y Tematización Dual (`RF-33`, `RF-34`)
- **Contexto:** `Orders`, `OrderPayment`, `CsvExporter` y `AppsScriptOrderSyncAdapter` operan con los 5 valores base de `PaymentMethod` (`cash`, `debit_card`, `credit_card`, `transfer`, `other`), mientras el usuario necesita nombrar sus cuentas reales (*Efectivo*, *Nequi*, *Bancolombia*, *Nu Crédito*) y contar con soporte `Oscuro | Claro | Sistema` en `Perfil → Apariencia`.
- **Decisión:**
  1. Mantener `paymentMethod: PaymentMethod` como clasificación canónica obligatoria en `Expense`, `Income` y `OrderPayment`, y añadir el campo opcional **`paymentAccountId?: string`** enlazado a la entidad **`PaymentAccount`** (la cual declara `baseMethod: PaymentMethod` y `supportsInstallments: boolean`). Si una cuenta se archiva, los registros históricos conservan su `baseMethod` intacto.
  2. La eliminación de gastos e ingresos continúa ejecutando borrado directo con `ConfirmDialog` y registrando en `syncTombstones` (sin Papelera ni `deletedAt`).
  3. Implementar la tematización `Oscuro | Claro | Sistema` mediante clase `data-theme="dark" | "light"` en `<html>` leyendo los CSS Custom Properties de [tokens.css](../src/presentation/styles/tokens.css) (alternando entre los tokens *Light Fintech* vigentes y los tokens *Executive Cyber Command* `#0B1120` de [design.md](../design.md)).

---

## 2. Diagrama Entidad-Relación Actualizado (v2)

```mermaid
erDiagram
    EXPENSE_GROUP ||--o{ EXPENSE_ALLOCATION : "agrupa_gastos"
    EXPENSE_GROUP ||--o{ INCOME : "agrupa_ingresos"
    EXPENSE_GROUP ||--o{ BUDGET : "tiene_tope"
    EXPENSE_GROUP ||--o{ SAVINGS_GOAL : "tiene_meta"
    EXPENSE_GROUP ||--o{ ORDER : "agrupa_pedidos"
    EXPENSE_GROUP ||--o{ RECURRING_TEMPLATE : "programa"

    CATEGORY ||--o{ EXPENSE_ALLOCATION : "clasifica"
    CATEGORY ||--o{ BUDGET : "tiene_tope"
    CATEGORY ||--o{ RECURRING_TEMPLATE : "clasifica"

    EXPENSE ||--|{ EXPENSE_ALLOCATION : "se_divide_en"
    EXPENSE ||--o| RECEIPT_ATTACHMENT : "adjunta"

    INCOME }o--o| SAVINGS_GOAL : "aporta_ahorro"
    SAVINGS_GOAL {
        string id PK
        string name
        number targetAmountMinor
        string groupId FK
        string targetOn
        string color
        string icon
        boolean isArchived
        string createdAt
        string updatedAt
    }

    INCOME {
        string id PK
        number amountMinor
        number savedAmountMinor
        number savedPct
        string currency
        number baseAmountMinor
        string occurredOn
        string title
        string sourceTag
        string groupId FK
        string savingsGoalId FK
        string paymentMethod
        boolean includeInPnl
        string note
        string createdAt
        string updatedAt
    }

    EXPENSE {
        string id PK
        number totalAmountMinor
        number baseAmountMinor
        string occurredOn
        string merchant
        string paymentMethod
        string paymentAccountId FK
        string source
        number installmentCount
        string installmentGroupId
        number installmentNumber
        string createdAt
        string updatedAt
    }

    PAYMENT_ACCOUNT {
        string id PK
        string name
        string baseMethod
        boolean supportsInstallments
        string icon
        string color
        boolean isArchived
        string createdAt
    }

    PAYMENT_ACCOUNT ||--o{ EXPENSE : "registra_pago_con"
    PAYMENT_ACCOUNT ||--o{ INCOME : "recibe_en"

    RECURRING_TEMPLATE {
        string id PK
        string kind
        string title
        number amountMinor
        number savedPct
        string groupId FK
        string categoryId FK
        string sourceTag
        string frequency
        string nextDueOn
        boolean isActive
    }
```

---

## 3. Contratos TypeScript Nuevos y Extendidos

### 3.1 `src/domain/models/common.ts` (extensiones)
```ts
export type ExpenseSource =
  | 'manual'
  | 'ocr_gemini'
  | 'ocr_tesseract'
  | 'recurring'
  | 'voice_nl'
  | 'text_nl'
  | 'pdf_import'
  | 'csv_import';

export type RecurringKind = 'expense' | 'income';

export type DashboardCalculationMode = 'paid' | 'consumed';

export type MovementsViewTab = 'list' | 'calendar' | 'incomes';
```

### 3.2 `src/domain/models/income.ts` y `src/domain/models/savings-goal.ts` (nuevos)
```ts
import type { CurrencyCode, PaymentMethod } from './common';

export interface Income {
  id: string;
  amountMinor: number;
  currency: CurrencyCode;
  exchangeRateToBase?: number;
  baseAmountMinor: number;
  /** Monto apartado como ahorro de este ingreso (<= baseAmountMinor) */
  savedAmountMinor: number;
  /** Porcentaje entero/decimal ligero usado al calcular el ahorro (0..100) */
  savedPct?: number;
  savingsGoalId?: string;
  occurredOn: string; // YYYY-MM-DD
  title: string;      // Ej: "Sueldo", "Freelance", "Aporte extra"
  sourceTag?: string; // Chip rápido opcional: "sueldo" | "freelance" | "venta" | "aporte"
  groupId: string;
  paymentMethod: PaymentMethod;
  /** Solo aplica si el grupo es business/event y se desea sumar explícitamente en P&L */
  includeInPnl?: boolean;
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmountMinor: number;
  /** Aportes manuales extra fuera de `Income.savedAmountMinor` */
  manualContributedMinor?: number;
  groupId?: string;
  targetOn?: string; // YYYY-MM-DD opcional
  color: string;
  icon: string;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}
```

### 3.3 `src/domain/models/expense.ts` (extensiones para cuotas `RF-30`)
```ts
export interface Expense {
  // ...campos existentes intactos...
  /** Cuenta / medio de pago específico opcional (ej: Nequi, Nu Crédito) — RF-33 */
  paymentAccountId?: string;
  /** Número total de cuotas si fue compra financiada (por defecto undefined / 1 = contado) */
  installmentCount?: number;
  /** Identificador compartido de todas las cuotas generadas desde la misma compra */
  installmentGroupId?: string;
  /** Índice de cuota 1..installmentCount */
  installmentNumber?: number;
  /** Fecha original de la compra cuando la cuota cae en un mes futuro (para modo Consumido) */
  purchasedOn?: string;
}

export interface PaymentAccount {
  id: string;
  name: string; // Ej: "Efectivo", "Nequi", "Nu Crédito"
  baseMethod: PaymentMethod;
  supportsInstallments: boolean;
  closingDay?: number; // Día de corte opcional (1..28) para tarjetas de crédito
  dueDay?: number;     // Día de pago opcional (1..28)
  icon: string;
  color: string;
  sortOrder: number;
  isSystem: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}
```
> **Regla de cálculo `Pagado | Consumido`:**
> - **Modo `Pagado` (default operativo):** suma cada fila cuyo `occurredOn` cae dentro del periodo (esto incluye las cuotas mensuales cuyo vencimiento/cargo cae en ese mes + los gastos de contado).
> - **Modo `Consumido`:** para cuotas de una compra (`installmentGroupId`), suma el **monto total original de la compra en el mes de `purchasedOn`**, evitando contar las cuotas repetidas en meses posteriores. Si una compra no tiene cuotas, `Pagado === Consumido`.

### 3.4 `src/domain/models/settings.ts` (extensiones)
```ts
export interface AppSettings {
  // ...campos existentes intactos...
  /** Día de inicio del ciclo mensual (1..28, default 1) — RF-31 */
  monthStartDay?: number;
  /** IDs de categorías fijadas en Inicio (máx. 3) — RF-27 */
  pinnedCategoryIds?: string[];
  /** Preferencia de privacidad al abrir Inicio — RF-27 */
  privacyModeEnabled?: boolean;
  /** Qué movimientos mostrar por defecto en Inicio — RF-32 */
  homeDisplayMode?: 'both' | 'expenses_only' | 'incomes_only';
  /** Apariencia de interfaz — RF-34 */
  themeMode?: 'light' | 'dark' | 'system';
  /** Recordatorios locales — RF-34 */
  remindersEnabled?: boolean;
}
```

### 3.5 Puertos Nuevos (`src/domain/ports/`)

1. **`src/domain/ports/natural-language.ts`**:
```ts
export interface ParsedEntryCandidate {
  kind: 'expense' | 'income';
  amountMinor?: number;
  merchantOrTitle?: string;
  occurredOn: string;
  paymentMethod?: PaymentMethod;
  suggestedGroupId?: string;
  suggestedCategoryId?: string;
  installmentCount?: number;
  confidence: 'high' | 'medium' | 'low';
  rawInput: string;
}

export interface INaturalLanguageParser {
  parse(
    text: string,
    context: {
      today: string;
      categories: Array<{ id: string; name: string; slug: string; scope: string }>;
      groups: Array<{ id: string; name: string; groupKind: string }>;
    },
  ): Promise<ParsedEntryCandidate>;
}
```

2. **`src/domain/ports/pdf-importer.ts`**:
```ts
export interface PdfParsedMovement {
  tempId: string;
  occurredOn: string;
  description: string;
  amountMinor: number;
  kind: 'expense' | 'income';
  paymentMethod?: PaymentMethod;
  suggestedCategoryId?: string;
  isPossibleDuplicate?: boolean;
}

export interface PdfImportExtraction {
  mode: 'single_receipt' | 'statement_batch' | 'image_fallback_needed';
  pageCount: number;
  movements: PdfParsedMovement[];
  warningMessage?: string;
}

export interface IPdfStatementExtractor {
  extract(file: File): Promise<PdfImportExtraction>;
}
```

---

## 4. Evolución de IndexedDB (`Dexie v3`)

```ts
// En src/infrastructure/persistence/dexie-db.ts
this.version(3).stores({
  incomes: 'id, occurredOn, groupId, sourceTag, savingsGoalId, paymentAccountId, createdAt',
  savingsGoals: 'id, groupId, isArchived, createdAt',
  paymentAccounts: 'id, baseMethod, isArchived, sortOrder',
  expenses: 'id, occurredOn, purchasedOn, installmentGroupId, paymentMethod, paymentAccountId, receiptId, createdAt, *tags',
});
```

---

## 5. Estructura Propuesta de Módulos Nuevos

```text
src/
├── domain/
│   ├── models/
│   │   ├── income.ts                      # Nuevo: Income
│   │   ├── payment-account.ts             # Nuevo: PaymentAccount
│   │   └── savings-goal.ts                # Nuevo: SavingsGoal
│   ├── ports/
│   │   ├── natural-language.ts            # Nuevo: INaturalLanguageParser
│   │   └── pdf-importer.ts                # Nuevo: IPdfStatementExtractor
│   └── services/
│       ├── calendar-aggregator.ts         # Nuevo: métricas diarias para Calendario y Lista unificada
│       ├── installment-calculator.ts      # Nuevo: cálculo cuotas y modo Pagado vs Consumido
│       ├── nl-entry-parser.ts             # Nuevo: parser determinista español (gasto/ingreso/cuotas)
│       ├── quick-insights.ts              # Nuevo: motor local offline para consultas del asistente
│       ├── savings-evaluator.ts           # Nuevo: progreso de metas desde Income.savedAmountMinor
│       └── period.ts                      # Extensión: soporte monthStartDay (1..28)
├── application/
│   ├── incomes/
│   │   ├── income-service.ts              # Nuevo: CRUD ingresos + cálculo % <-> monto ahorro
│   │   └── schemas.ts
│   ├── savings/
│   │   └── savings-goal-service.ts        # Nuevo: CRUD metas de ahorro
│   └── imports/
│       ├── pdf-import-service.ts          # Nuevo: orquestación extracción PDF + detección duplicados
│       └── csv-import-service.ts          # Nuevo: importador CSV externo
├── infrastructure/
│   ├── persistence/repositories/
│   │   ├── dexie-income-repository.ts
│   │   └── dexie-savings-goal-repository.ts
│   ├── voice/
│   │   └── web-speech-adapter.ts          # Wrapper Web Speech API con feature-detection seguro
│   └── pdf/
│       └── pdfjs-statement-extractor.ts   # Import() dinámico de pdfjs-dist + parser de extractos
└── presentation/
    ├── components/
    │   ├── navigation/AddActionSheet.tsx  # Nuevo: menú multimodal + Agregar
    │   ├── incomes/IncomeForm.tsx         # Nuevo: formulario Ingreso con ahorro %/$ y repetir
    │   ├── movements/CalendarGrid.tsx     # Nuevo: grilla L-D accesible
    │   └── dashboard/
    │       ├── PaymentMethodBreakdownCard.tsx
    │       └── SavingsGoalsCard.tsx
    └── pages/
        ├── QuickAssistantPage.tsx         # Nuevo: Por voz o escribiendo + consultas rápidas
        └── ImportPdfPage.tsx              # Nuevo: importación PDF (extracto o comprobante)
```
