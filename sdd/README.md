# Especificación SDD — Control de Gastos (Personal & Emprendimiento)

> **Estado general:** `Listo para revisión`  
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
| **05** | [05-implementation-plan.md](./05-implementation-plan.md) | Plan de construcción incremental (Fases 0 a 6), matriz de trazabilidad `RF → Módulo → Verificación` y notas del entorno local. | `Listo para revisión` |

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

- **Identificadores de Requisitos:** `RF-01` a `RF-21` (funcionales) y `RNF-01` a `RNF-07` (no funcionales).
- **Manejo Monetario:** Todos los montos se almacenan internamente como enteros en unidad menor (`amountMinor`) junto a su código ISO (`currency`) para evitar errores de redondeo de punto flotante.
- **Idioma de la Interfaz:** Español natural, etiquetas explícitas sobre todos los campos numéricos y unidades visibles (`COP`, `USD`, `%`).
- **Principio de Seguridad de Datos:** Aunque no exista backend en la Fase 1, la app incluye exportación CSV y respaldo/restauración completo en JSON para que el usuario nunca pierda su historial financiero.
