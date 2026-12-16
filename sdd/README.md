# Especificación SDD — Control de Gastos (Personal & Emprendimiento)

> **Estado general:** `v1–v2 Implementadas` · `v3 Brandbook & UI Spec (En revisión)`  
> **Enfoque:** *Spec-Driven Development* (SDD) · *Mobile-First* · *Local-First PWA* · *Zero Heavy Backend*  
> **Referencia de diseño base:** [design.md](../design.md)

---

## 1. Visión del Producto

**Control de Gastos — Personal & Emprendimiento** es una aplicación web progresiva (*PWA*) diseñada con enfoque **mobile-first** para uso personal diario. Permite registrar, clasificar y analizar tanto los gastos del día a día como los gastos operativos del emprendimiento (y proyectos o temporadas específicas como *Gastos Navidad*) sin depender de un servidor backend complejo ni costoso.

La aplicación prioriza:
1. **Captura sin fricción desde factura física o digital:** tomar una foto o elegir una imagen de la galería, extraer automáticamente comercio, fecha, total, impuestos y categoría sugerida, y confirmar en segundos.
2. **Registro manual ultrarrápido:** registrar un gasto cotidiano en menos de 15 segundos desde el teléfono con una sola mano.
3. **Separación real y flexible:** aislar o combinar gastos por **Grupos** (*Gastos Personales*, *Gastos Emprendimiento*, *Gastos Navidad*, etc.) y **Categorías** (*Restaurante*, *Medicamentos*, *Recreación*, *Insumos*, etc.), incluyendo la posibilidad de dividir una misma factura entre múltiples grupos.
4. **Control de pedidos y abonos del emprendimiento:** registrar pedidos de clientes, pagos totales o anticipos/saldos por cobrar, estados de entrega y comprobantes de transferencia.
5. **Visibilidad financiera y cruce P&L accionable:** tableros estadísticos oscuros de alto contraste (*Executive Cyber Command*, heredado de [design.md](../design.md)) que cruzan ingresos cobrados y ventas vs. gastos para identificar ganancias o pérdidas reales, con cifras tabulares exactas y presupuestos.

---

## 2. Índice de Documentos SDD

| Orden | Documento | Propósito | Estado |
| :---: | :--- | :--- | :---: |
| **00** | [design.md](../design.md) | Sistema de diseño base (*Executive Cyber Command*), principios `P1–P4`, heurísticas de Nielsen, patrones de lectura, principios UI, interacción de Tognazzini y 12 principios de movimiento. | `Vigente (Referencia)` |
| **01** | [01-product-spec.md](./01-product-spec.md) | Alcance del producto, requisitos funcionales (`RF-01`–`RF-21`: gastos, pedidos, pagos, P&L y sincronización con Google Sheets), funcionalidades adicionales, RNF y criterios de aceptación. | `Listo para revisión` |
| **02** | [02-ux-design-spec.md](./02-ux-design-spec.md) | Tokens visuales, tipografía, arquitectura de información (`P1–P4`), heurísticas UX/UI/interacción/movimiento, mapa de navegación con `Pedidos` (sync Sheets) y `P&L`, flujo OCR guiado y estados. | `Listo para revisión` |
| **03** | [03-architecture.md](./03-architecture.md) | Stack ligero sin backend robusto, *ADRs* (incluida integración híbrida Google Apps Script), arquitectura limpia en capas (`orders`, `sync`, `pnl-calculator.ts`), diagramas y pruebas. | `Listo para revisión` |
| **04** | [04-data-model.md](./04-data-model.md) | Modelo entidad-relación, mapeo exacto con las hojas `Pedidos` y `Detalle_Pedidos` de Google Sheets, tipos TypeScript, reglas P&L, contrato OCR, índices Dexie y CSV/JSON. | `Listo para revisión` |
| **05** | [05-implementation-plan.md](./05-implementation-plan.md) | Plan de construcción incremental (Fases 0 a 6), matriz de trazabilidad `RF → Módulo → Verificación` y notas del entorno local. | `Implementado` |
| **06** | [06-v2-gap-analysis-and-product-spec.md](./06-v2-gap-analysis-and-product-spec.md) | Análisis comparativo frente a las **15 pantallas** de referencia y especificación v2 aprobada (`RF-22`–`RF-34`, `RNF-08`–`RNF-11`). | `Aprobado` |
| **07** | [07-v2-ux-design-spec.md](./07-v2-ux-design-spec.md) | Árbol de IA v2 definitivo (`Inicio \| Movimientos \| + Agregar \| Pedidos \| Tableros` + `Perfil`), diseño UX/UI Light/Dark y flujos multimodales. | `Aprobado` |
| **08** | [08-v2-architecture-and-data-model.md](./08-v2-architecture-and-data-model.md) | ADRs v2 (`ADR-08`–`ADR-12`), separación `Income` vs. `OrderPayment`, `PaymentAccount`, parser NL offline, PDF cliente y Dexie v3 + Supabase. | `Aprobado` |
| **09** | [09-v2-implementation-plan.md](./09-v2-implementation-plan.md) | Plan incremental por fases (Fases 7 a 12) y matriz de trazabilidad `RF-22..RF-34`. | `Implementado` |
| **10** | [10-v3-brandbook-and-ui-spec.md](./10-v3-brandbook-and-ui-spec.md) | Brandbook v3 (*Carbon & Lime Neo-Fintech + Pastel Tiles*), tokens Light/Dark, paleta pastel, especificaciones de componentes y plan V3.1–V3.4. | `Aprobado` |
| **11** | [11-v3-design-system-ui-kit.md](./11-v3-design-system-ui-kit.md) | Sistema de Diseño y **UI Kit v3** (*Atomic Design*): tokens CSS completos, inventario de 16 componentes, estados, variantes y guía Do/Don't. | `Listo para revisión` |

---

## 3. Flujo de Trabajo SDD (Spec-Driven Development)

```mermaid
flowchart LR
    S1["1. Especificación (SDD)"] --> S2["2. Revisión y Ajustes"]
    S2 --> S3["3. Implementación Incremental (Fases 0-6)"]
    S3 --> S4["4. Verificación (Tests + Mobile + WCAG)"]
    S4 -->|"Nueva necesidad o ajuste"| S1
```

1. **Especificación (Actual):** Todos los requisitos (`RF-01`..`RF-21`), pantallas, contratos de datos y decisiones técnicas quedan acordados antes de escribir código de producción.
2. **Revisión y Ajustes:** El usuario valida moneda predeterminada, motor de lectura de facturas preferido y alcance de la primera entrega.
3. **Implementación Incremental:** Cada fase del [plan de implementación](./05-implementation-plan.md) produce una funcionalidad completa, navegable en móvil y respaldada por pruebas unitarias.
4. **Verificación:** Ninguna fase se da por cerrada sin validar criterios de aceptación (*Given / When / Then*), pruebas automatizadas y cumplimiento visual de [design.md](../design.md).

---

## 4. Convenciones Transversales

- **Identificadores de Requisitos:** `RF-01` a `RF-34` (funcionales) y `RNF-01` a `RNF-11` (no funcionales).
- **Manejo Monetario:** Todos los montos se almacenan internamente como enteros en unidad menor (`amountMinor`) junto a su código ISO (`currency`) para evitar errores de redondeo de punto flotante.
- **Idioma de la Interfaz:** Español natural, etiquetas explícitas sobre todos los campos numéricos y unidades visibles (`COP`, `USD`, `%`).
- **Principio de Seguridad de Datos:** Aunque no exista backend en la Fase 1, la app incluye exportación CSV y respaldo/restauración completo en JSON para que el usuario nunca pierda su historial financiero.
