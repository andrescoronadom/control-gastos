# 09 — Plan de Implementación Incremental v2 (Fases 7–12)

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `09-v2-implementation-plan.md` · **Estado:** `Aprobado (IA v2 definida)`  
> **Continúa desde:** Fases 0–6 implementadas ([05-implementation-plan.md](./05-implementation-plan.md))

---

## 1. Estrategia de Entrega Incremental

Cada fase de la v2 entrega funcionalidad completa, verificable con pruebas unitarias/de componente en `Vitest + fake-indexeddb` y desplegable sin romper la operación diaria existente (**Gastos**, **Escaneo**, **Pedidos**, **Google Sheets sync** y **Supabase sync**).

```mermaid
flowchart LR
    F7["Fase 7: Ingresos + Ahorro + Dexie v3"] --> F8["Fase 8: Movimientos Lista | Calendario | Ingresos"]
    F8 --> F9["Fase 9: Inicio Balance + Privacidad + Categorías Fijadas"]
    F9 --> F10["Fase 10: + Agregar Multimodal (Voz/Texto + PDF + Asistente)"]
    F10 --> F11["Fase 11: Metas + Medio de Pago + Cuotas + Ciclo Mensual"]
    F11 --> F12["Fase 12: Perfil Hub + Categorías Grilla + Medios Propios + Etiquetas + Tema"]
```

---

## 2. Detalle de Fases 7 a 12

### Fase 7 — Ingresos, Apartado de Ahorro, Dexie v3 y Sync Nube (`RF-22`)
**Objetivo:** Habilitar el registro de ingresos no ligados a pedidos, ahorro apartado (`%` ↔ `$`), recurrencia directa y trazabilidad en Dexie/Supabase/Backup.
- **Dominio & Persistencia:**
  - Crear `Income` (`src/domain/models/income.ts`) y `SavingsGoal` (`src/domain/models/savings-goal.ts`).
  - Migrar `AppDatabase` a **`.version(3)`** agregando tablas `incomes` y `savingsGoals` (`src/infrastructure/persistence/dexie-db.ts`) e implementar `DexieIncomeRepository`.
  - Extender `SyncEntityType` (`'income'`, `'savings_goal'`), `cloud-sync-engine.ts` y `JsonBackupService` (`version: 2` retrocompatible con respaldos `v1`).
- **Aplicación:**
  - Crear `income-service.ts` (`createIncome`, `updateIncome`, `deleteIncome`), validaciones Zod y lógica bidireccional `Porcentaje (%) ↔ Monto ($)` en enteros.
  - Extender `RecurringTemplate` con `kind?: 'expense' | 'income'` para soportar ingresos recurrentes (*Sueldo* mensual/quincenal).
- **Presentación:**
  - Agregar `SegmentedControl` **`Gasto | Ingreso`** en `ManualExpensePage` (o ruta dedicada `/ingresos/nuevo` + parámetro `?tipo=ingreso`) y botón **`+ Nueva`** categoría inline (`RF-23`).
  - Crear vista/panel **`Ingresos`** con KPI del mes, ahorro apartado, listado de entradas y dos gráficas Recharts de 6 meses (*Ingresos* y *Ahorro acumulado*).
- **Criterio de salida:** Tests unitarios e integración de `income-service.ts`, migración Dexie `v2 → v3` sin pérdida de datos, round-trip de backup `v1` y `v2`, y suite UI de creación de ingreso con ahorro `%`/`$`.

---

### Fase 8 — `Movimientos` con Navegador Mensual, `Calendario` y `Lista` Unificada (`RF-26`)
**Objetivo:** Unificar ingresos y egresos en `Movimientos` con navegación mes a mes y vista calendario visual.
- **Dominio:** Crear `calendar-aggregator.ts` para agrupar ingresos y gastos por día `YYYY-MM-DD`, calcular totales diarios y banderas de actividad.
- **Presentación:**
  - Añadir navegador mensual **`< Mes Año ⌄ >`** en `Movimientos` (manteniendo acceso rápido a `Mes actual`).
  - Añadir control segmentado **`Lista` | `Calendario` | `Ingresos`**.
  - Actualizar **`Lista`** para mostrar ingresos (`+ $...`) y gastos (`- $...`) en una línea temporal unificada filtrable por grupo, búsqueda, categoría y método.
  - Construir **`CalendarGrid.tsx`** (`L M X J V S D`) con puntos accesibles (verde/rojo + `aria-label`) y filtro inmediato del listado inferior al seleccionar un día.
  - Añadir botón compacto de acceso a recurrentes (`⇄ Fijos`) en el encabezado de `Movimientos`.
- **Criterio de salida:** Tests unitarios de `calendar-aggregator.ts` y test de componente en `MovimientosPage.test.tsx` validando cambio de pestañas `Lista → Calendario → Ingresos`, selección de día y ocultamiento correcto por grupo.

---

### Fase 9 — `Inicio` Renovado: Balance del Mes, Privacidad y Categorías Fijadas (`RF-27`)
**Objetivo:** Llevar a `Inicio` una lectura financiera limpia centrada en *Balance = Ingresos − Gastos* con privacidad en 1 toque, avatar directo a `Perfil` y filtro estricto por grupo.
- **Presentación:**
  - Actualizar header de `Inicio` con **Saludo + Nombre de usuario**, botón **Modo Privacidad** (`👁` con máscara `$ ••••••`), estado Supabase y **Avatar / Botón Perfil (`/perfil`)**.
  - Incorporar navegador mensual en `Inicio` (`< Mes Año >`) y **Hero Balance del Mes** (cifra principal + sub-resumen desplegable *Ingresos · Gastos* + barra de presupuesto del grupo activo).
  - Añadir fila **`+ Fijar categoría`** (hasta 3 categorías pineadas configurables en `settings.pinnedCategoryIds`).
  - Actualizar estado vacío de `Inicio` con los 3 CTAs directos (`+ Ingreso`, `+ Gasto`, `Por voz o texto`) y respetar el filtro estricto por grupo en *Últimos movimientos*.
- **Criterio de salida:** Tests en `HomePage.test.tsx` cubriendo cálculo de Balance del mes, toggle de Modo Privacidad, fijado de categoría, enlace a `/perfil` y estado vacío sin filas en `$ 0`.

---

### Fase 10 — Barra Central `+ Agregar` Multimodal: Voz, Texto Natural, PDF y Asistente (`RF-23`, `RF-24`, `RF-25`, `RF-28`)
**Objetivo:** Reorganizar la barra inferior móvil al orden definitivo (`Inicio | Movimientos | + Agregar | Pedidos | Tableros`) y reducir a segundos el registro desde cualquier origen con confirmación obligatoria.
- **Dominio:**
  - Crear `nl-entry-parser.ts` (montos latinos `3500`, `45.000`, `2M`, fechas relativas, método de pago, grupo, categoría, `en N cuotas`, gasto vs. ingreso).
  - Crear `quick-insights.ts` para responder consultas locales (*Gastos del mes*, *Este año*, *En qué gasté más*, *Vs. mes pasado*, *Más grandes*, *Presupuestos*) y obtener `"Lo que más anotas"`.
- **Infraestructura:**
  - Crear `WebSpeechVoiceAdapter` (`src/infrastructure/voice/web-speech-adapter.ts`) con detección segura sin lanzar errores en navegadores incompatibles (`RNF-10`).
  - Instalar `pdfjs-dist` y crear `PdfjsStatementExtractor` (`src/infrastructure/pdf/pdfjs-statement-extractor.ts`) cargado mediante **`import()` diferido** (`RNF-09`), con fallback a renderizado `<canvas>` → `IReceiptExtractor` para PDFs escaneados (`RNF-08`).
- **Presentación:**
  - Actualizar `AppShell.tsx` con los 5 destinos definitivos (`Inicio | Movimientos | + Agregar | Pedidos | Tableros`) + acceso a `Perfil & Gestión` en header móvil y sidebar desktop.
  - Construir `AddActionSheet.tsx` (menú `+ Agregar` con los 4 accesos) + ruta `/asistente` (`QuickAssistantPage.tsx`) y `/importar-pdf` (`ImportPdfPage.tsx`).
- **Criterio de salida:** Suite exhaustiva de pruebas unitarias para `nl-entry-parser.ts` (≥ 15 frases reales) y `quick-insights.ts`, tests de `pdf-import-service.ts` con detección de duplicados (`RF-12`), test de `AppShell` con el nuevo orden de navegación y build verificado con chunk separado para PDF.

---

### Fase 11 — Metas de Ahorro, Medio de Pago, Cuotas (`Pagado | Consumido`) y Ciclo Mensual (`RF-29`, `RF-30`, `RF-31`)
**Objetivo:** Completar el tablero analítico avanzado y la personalización de ciclo financiero.
- **Dominio & Aplicación:**
  - Crear `savings-evaluator.ts` y `savings-goal-service.ts` para seguir progreso de metas alimentadas desde `Income.savedAmountMinor` o aportes manuales (`RF-29`).
  - Crear `installment-calculator.ts` para dividir compras en cuotas (`installmentCount = 2..60`) generando cuotas mensuales enlazadas por `installmentGroupId`, y soportar modo `'paid' | 'consumed'` en `analytics-calculator.ts` (`RF-30`).
  - Extender `period.ts` con `monthStartDay` (`1..28`, `RF-31`) y crear `csv-import-service.ts` para importar archivos CSV externos.
- **Presentación:**
  - Añadir a `DashboardPage`: conmutador **`Pagado | Consumido`**, tarjeta **`Presupuestos y metas`** (incluyendo CRUD/progreso de metas de ahorro), y tarjeta **`Por medio de pago`**.
  - Añadir selector de `Cuotas` en compras con `Tarjeta Crédito` dentro de `ManualExpensePage`.
  - Añadir en `ManagementPage → Configuración`: selector **`Día de inicio del mes (1–28)`** e **`Importar desde CSV/Excel`**.
- **Criterio de salida:** Tests unitarios de `installment-calculator.ts`, `savings-evaluator.ts`, `period.ts` con `monthStartDay = 15`, pruebas en `DashboardPage.test.tsx` (`Pagado` vs. `Consumido` y desglose por medio de pago), `typecheck`, suite completa de Vitest y `vite build` limpio.

---

### Fase 12 — `Perfil & Gestión`, Medios de Pago Personalizables, Etiquetas y Apariencia (`RF-32`–`RF-34`)
**Objetivo:** Transformar `Gestión` en el hub modular `Perfil` (`/perfil` con alias `/gestion`), dar control de cuentas de pago, etiquetas, preferencias de Inicio y tematización Claro/Oscuro/Sistema.
- **Dominio & Persistencia:**
  - Crear `PaymentAccount`, `DexiePaymentAccountRepository` (`ADR-12`) y extender `JsonBackupService` v2 + `cloud-sync-engine.ts` para sincronizar `'payment_account'`.
- **Presentación:**
  - Rediseñar `ManagementPage` como hub **`Perfil & Gestión`** con tarjeta de cuenta, accesos rápidos con contadores en vivo y sub-vistas dedicadas: **`Categorías` (grilla 3 cols + conteo + `+ Nueva`)**, **`Medios de pago`** (*Débito, efectivo y transferencias* / *Crédito `cuotas`*), **`Recurrentes`**, **`Grupos`**, **`Etiquetas #`**, **`Preferencias`** (`Inicio: Ambos | Solo gastos | Solo ingresos`, `Día inicio de mes`, `Grupo default`) y **Datos / Integraciones**.
  - Implementar selector **`Apariencia: Oscuro | Claro | Sistema`** en `tokens.css` y preferencias de **Notificaciones / Recordatorios locales**.
- **Criterio de salida:** Tests CRUD de `PaymentAccount` (`Crédito cuotas`), vista de grilla de categorías con contadores reales, CRUD de etiquetas, filtro `homeDisplayMode` y cambio de tema Claro/Oscuro sin errores.

---

## 3. Matriz de Trazabilidad v2 (`RF-22`..`RF-34`)

| Requisito | Fase | Módulos Clave | Verificación Principal |
| :--- | :---: | :--- | :--- |
| **RF-22** Ingresos, ahorro y panel 6m | 7 | `income.ts`, `income-service.ts`, `IncomeForm.tsx`, `dexie-db.ts` (v3) | Tests cálculo `% ↔ $`, persistencia Dexie v3, sync/backup y UI 6m |
| **RF-23** Menú `+ Agregar` y `+ Nueva` cat. | 7, 10 | `AddActionSheet.tsx`, `ManualExpensePage.tsx`, `QuickCategorySheet` | Test inline category sin pérdida de borrador + menú táctil |
| **RF-24** Texto natural y Voz | 10 | `nl-entry-parser.ts`, `WebSpeechVoiceAdapter`, `QuickAssistantPage.tsx` | Tests de frases coloquiales + fallback sin Web Speech API |
| **RF-25** Importación PDF cliente | 10 | `pdfjs-statement-extractor.ts`, `pdf-import-service.ts`, `ImportPdfPage.tsx` | Test chunk separado, parser multi-movimiento, duplicados y fallback imagen |
| **RF-26** `Lista \| Calendario \| Ingresos` | 8 | `calendar-aggregator.ts`, `CalendarGrid.tsx`, `MovementsPage.tsx` | Tests de agregación diaria, cambio de mes y selección de día |
| **RF-27** `Inicio` Balance + Privacidad | 9 | `HomePage.tsx`, `useSettings.ts`, `useFilterStore` | Tests Balance del mes, enmascarado `👁`, categorías fijadas y estado vacío |
| **RF-28** Asistente consultas locales | 10 | `quick-insights.ts`, `QuickAssistantPage.tsx` | Tests de agregaciones offline y sugerencias frecuentes |
| **RF-29** Metas de ahorro + Medio pago | 11 | `savings-goal.ts`, `savings-evaluator.ts`, `PaymentMethodBreakdownCard` | Tests progreso metas + desglose exacto por `PaymentMethod` |
| **RF-30** Cuotas + `Pagado \| Consumido` | 11 | `installment-calculator.ts`, `analytics-calculator.ts`, `DashboardPage` | Tests de cuotas `1..N` y no doble conteo entre `Pagado` y `Consumido` |
| **RF-31** Ciclo mensual + Import CSV | 11 | `period.ts` (`monthStartDay`), `csv-import-service.ts`, `ManagementPage` | Tests de rangos con corte día 15/25 e importación CSV segura |
| **RF-32** Perfil Hub + Grilla Categorías | 12 | `ManagementPage`, `CategoryGridView`, `AppSettings.homeDisplayMode` | Tests de contadores en vivo, grilla + `+ Nueva` y preferencia Inicio |
| **RF-33** Medios propios + Etiquetas `#` | 12 | `PaymentAccount`, `DexiePaymentAccountRepository`, `PaymentAccountsPage`, `TagsPage` | Tests CRUD cuentas Débito/Crédito + compatibilidad `baseMethod` + etiquetas |
| **RF-34** Apariencia + Recordatorios | 12 | `tokens.css` (`dark`/`light`/`system`), `NotificationsSettings` | Tests persistencia de tema Claro/Oscuro/Sistema y recordatorios |

---

## 4. Arquitectura Aprobada y Siguiente Paso

- **Navegación móvil fijada:** Barra inferior de 5 posiciones **`Inicio | Movimientos | + Agregar | Pedidos | Tableros`**, con **`Perfil & Gestión` (`/perfil` · alias `/gestion`)** en el avatar del header superior (y en sidebar desktop).
- **Siguiente paso sugerido:** Iniciar implementación incremental con la **Fase 7** (*Ingresos, apartado opcional de ahorro `% ↔ $`, recurrencia, gráficas de 6 meses y migración Dexie v3 + Supabase*).
