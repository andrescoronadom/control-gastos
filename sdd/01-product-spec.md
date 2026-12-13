# 01 — Especificación de Producto (Product Spec)

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `01-product-spec.md` · **Estado:** `Listo para revisión`

---

## 1. Contexto, Problema y Objetivos

### 1.1 Problema a Resolver
Cuando se gestiona un emprendimiento a título personal, los gastos del negocio y los gastos personales suelen mezclarse en las mismas cuentas, tarjetas o compras de supermercado. Guardar facturas en papel o anotarlas en notas dispersas provoca:
- Pérdida de trazabilidad sobre cuánto cuesta realmente operar el emprendimiento frente a cuánto se gasta en vida personal.
- Descontrol sobre pedidos pendientes, anticipos recibidos, saldos por cobrar a clientes y fechas de entrega.
- Incertidumbre real al cierre del mes: al no cruzar pedidos cobrados contra gastos del emprendimiento, no se sabe con exactitud si hubo ganancia o pérdida.
- Olvido de gastos pequeños o pagos en efectivo al final del mes.
- Falta de visibilidad oportuna sobre categorías críticas (*Restaurante*, *Medicamentos*, *Recreación*, *Insumos*) o campañas temporales (*Gastos Navidad*).
- Fricción al registrar gastos y abonos desde el celular justo después de pagar o recibir una transferencia.

### 1.2 Objetivos del Producto
1. **Registrar cualquier gasto desde el móvil en segundos**, tanto escaneando una foto de la factura como de forma manual.
2. **Separar y agrupar con claridad** mediante grupos configurables (*Gastos Personales*, *Gastos Emprendimiento*, *Gastos Navidad*, proyectos) y categorías personalizables.
3. **Gestionar pedidos y pagos de clientes**, controlando anticipos, abonos parciales, saldos pendientes y comprobantes de pago.
4. **Cruzar ingresos de pedidos contra gastos** en un tablero de **Ganancias y Pérdidas (P&L)** claro para evaluar la rentabilidad real del emprendimiento y cada campaña.
5. **Operar de forma local y privada sin backend robusto**, funcionando incluso sin conexión a internet (*PWA offline-first*) y con respaldo portable.

### 1.3 Usuario Objetivo y Escenario de Uso
- **Usuario único (uso personal):** Emprendedor/a que registra compras en campo (proveedores, supermercado, farmacia, restaurantes, domicilio) principalmente desde su smartphone (`360px–430px`) y revisa balances periódicos desde móvil o escritorio.

---

## 2. Alcance y Requisitos Funcionales

### 2.1 Core — Fase 1 (MVP Esencial)

| ID | Requisito | Descripción Funcional |
| :--- | :--- | :--- |
| **RF-01** | **Registro desde foto de factura (OCR / IA)** | Permitir capturar una foto con la cámara trasera del móvil o seleccionar una imagen de la galería. Comprimir la imagen localmente, extraer automáticamente comercio/emisor, fecha, monto total, impuesto/IVA (si aparece), lista opcional de ítems y sugerencia de categoría. Mostrar una pantalla de revisión comparativa (imagen vs. campos extraídos) para validar o corregir antes de guardar. Si el OCR falla o está offline, permitir completar los campos manualmente conservando la foto adjunta. |
| **RF-02** | **Registro manual rápido** | Permitir crear un gasto manualmente en menos de 15 segundos: monto prominente con teclado numérico, fecha predeterminada de hoy, selector rápido de grupo, selector por chips de categoría, método de pago, comercio/descripción breve, nota opcional y foto adjunta opcional. |
| **RF-03** | **Clasificación por categorías personalizables** | Permitir crear, editar, reordenar y archivar categorías personalizadas con nombre, ícono, color semántico y ámbito (`personal`, `emprendimiento` o `ambos`). Incluir catálogo inicial precargado: *Restaurante*, *Medicamentos*, *Recreación*, *Mercado / Hogar*, *Transporte*, *Servicios Públicos*, *Insumos / Materia Prima*, *Empaques y Desechables*, *Envíos / Domicilios*, *Marketing y Publicidad* y *Otros*. |
| **RF-04** | **Grupos de gastos personalizables** | Permitir crear, editar y archivar grupos independientes (ej. *Gastos Personales*, *Gastos Emprendimiento*, *Gastos Navidad*). Cada grupo admite tipo (`personal`, `business`, `event`), descripción, color/ícono identificador, presupuesto objetivo opcional, rango de fechas opcional (ideal para eventos o temporadas) y estado (`activo` o `archivado`). |
| **RF-05** | **Tableros con datos estadísticos** | Mostrar indicadores clave (total del periodo, promedio diario, gasto del emprendimiento vs. personal, variación frente al periodo anterior), distribución por categoría (gráfica + lista ordenada con porcentajes), evolución temporal diaria/semanal/mensual y comparativa entre grupos. Todos los gráficos responden a filtros de periodo (`Hoy`, `7 días`, `Mes actual`, `Mes anterior`, `Rango personalizado`), grupo y categoría. |
| **RF-18** | **Registro y gestión de pedidos** | Permitir registrar pedidos del emprendimiento o campañas con cliente (nombre y teléfono opcional), detalle de ítems o monto global, costo de envío/descuento opcional, fecha de pedido (`orderedOn`), fecha de entrega (`deliveryOn`), grupo asociado (por defecto *Gastos Emprendimiento*), estado operativo (`Pendiente → En preparación → Entregado` o `Cancelado`) y notas. |
| **RF-19** | **Registro de pagos y abonos de pedidos** | Permitir registrar el pago total o múltiples abonos parciales (anticipo + saldo) para cada pedido: monto, fecha de pago (`paidOn`), método de pago, comprobante opcional (captura de transferencia comprimida en cliente) y soporte para marcar un pago como reembolsado (`refunded`). Calcula automáticamente el total cobrado, el saldo pendiente y el estado de pago (`Sin pagar`, `Abonado`, `Pagado`, `Excedido`). |
| **RF-20** | **Cruce de Ganancias y Pérdidas (P&L)** | Cruzar automáticamente los pedidos y pagos registrados contra los gastos operativos del mismo periodo y grupo(s). Por defecto evalúa grupos tipo `business` (con opción de incluir/filtrar campañas `event` como *Gastos Navidad*, excluyendo `personal` para no distorsionar la rentabilidad, salvo que el usuario active el consolidado global). Muestra: **Ingresos Cobrados (Caja)**, **Ventas Totales**, **Saldo por Cobrar (Cartera)**, **Gastos Operativos**, **Ganancia o Pérdida de Caja**, **Resultado Proyectado** y **Margen %**. Adicionalmente permite vincular opcionalmente gastos directos a un pedido (`orderId`) para ver su rentabilidad individual sin duplicar montos en el tablero global. |
| **RF-21** | **Sincronización de pedidos con Google Sheets (Apps Script existente)** | Importar automáticamente (al abrir con conexión) y bajo demanda (`↻ Sincronizar`) los pedidos recibidos desde el sitio web en las hojas `Pedidos` y `Detalle_Pedidos` mediante un endpoint Apps Script autenticado con `FINANCE_API_TOKEN` vía `POST`. La importación es idempotente por llave natural (`QG-YYYYMMDD-XXXXXXXX`) para evitar duplicados. Permite crear pedidos manuales (WhatsApp/Instagram) en la app y, de forma opcional configurable (*write-back*), actualizar la columna `Estado` en `Pedidos` (respetando exactamente el valor `'Cancelado'` para liberar cupos diarios en `Capacidad_Logística`) y registrar abonos en una pestaña dedicada `Pagos_Pedidos`. |

---

### 2.2 Funcionalidades Adicionales Recomendadas (Para Control Real de Gastos)

Las siguientes capacidades cierran brechas frecuentes cuando se mezclan finanzas personales y de emprendimiento:

#### Fase 1.5 — Alto Impacto Operativo (Recomendadas justo tras el MVP)

| ID | Requisito | Por qué es importante para el control |
| :--- | :--- | :--- |
| **RF-06** | **Presupuestos por grupo o categoría con alertas de umbral** | Sin límite de referencia, ver estadísticas es solo descriptivo. Permite fijar un tope mensual o por evento (ej. *Gastos Navidad*: `$1.200.000`, *Restaurante*: `$300.000`) con semáforo visual: verde (`< 75%`), ámbar (`75%–99%`) y rojo (`≥ 100%`). |
| **RF-07** | **División de factura (*Split*) entre grupos y categorías** | Muy común al emprender: comprar en el mismo supermercado insumos de repostería y víveres de la casa en una sola factura. Permite repartir el monto total de un mismo comprobante entre 2 o más pares `(Grupo, Categoría)` conservando una única foto adjunta y garantizando que la suma coincida exactamente con el total. |
| **RF-08** | **Control por método de pago** | Registrar si se pagó con *Efectivo*, *Tarjeta Débito*, *Tarjeta Crédito*, *Transferencia / Billetera digital* u otro medio personalizable. Permite saber cuánto salió en efectivo vs. cuentas/tarjetas y filtrar en el tablero. |
| **RF-09** | **Búsqueda avanzada y galería/visor de facturas** | Buscar rápidamente por comercio, nota, monto exacto o rango de fechas, y abrir en alta legibilidad cualquier comprobante guardado para reclamos, garantías o soporte contable. |
| **RF-10** | **Exportación CSV/Excel y Respaldo JSON completo** | Al ser local-first sin servidor central, es indispensable poder exportar movimientos filtrados, pedidos, pagos de pedidos y resumen P&L a CSV (compatible con Excel para contador o declaración) y generar/restaurar un archivo `.json` completo (gastos, pedidos, pagos, grupos, categorías, presupuestos y opción con/sin imágenes) para cambiar de teléfono sin perder información. |

#### Fase 2 — Productividad y Control Avanzado

| ID | Requisito | Por qué es importante para el control |
| :--- | :--- | :--- |
| **RF-11** | **Gastos recurrentes y plantillas en 1 toque** | Arriendo, internet, plan celular, suscripciones de diseño o servicios fijos se repiten cada mes. Mostrar recordatorios de vencimiento y permitir confirmarlos con un solo toque (ajustando el monto si varió). |
| **RF-12** | **Detección de posibles duplicados** | Evita registrar dos veces una misma factura (por ejemplo, al fotografiar un recibo que ya se había anotado manualmente). Alerta si existe otro gasto con mismo monto, comercio similar y diferencia `≤ 24 horas`. |
| **RF-13** | **Etiquetas transversales (*Tags*)** | Etiquetas libres como `#deducible`, `#reembolsable`, `#urgente` o `#pedido-cliente` para cruzar consultas más allá de la categoría fija. |
| **RF-14** | **Otros ingresos / aportes extraordinarios por grupo** | Dado que los ingresos comerciales provienen de `RF-18`/`RF-19`, permite registrar ingresos o aportes extraordinarios no ligados a un pedido formal (ej. inyección de capital o venta rápida sin orden) para completar el flujo neto del grupo. |
| **RF-15** | **Moneda configurable y gasto multidivisa opcional** | Moneda base configurable (por defecto `COP`, ajustable a `USD`, `MXN`, `EUR`, etc.) y campo opcional de tasa de cambio manual cuando se paga una herramienta o compra en otra divisa. |

#### Fase 3 — Evolución Opcional

| ID | Requisito | Descripción |
| :--- | :--- | :--- |
| **RF-16** | **Sincronización opcional en la nube** | Respaldo cifrado o sincronización entre móvil y PC mediante BaaS ligero (ej. Supabase/Firebase) solo si en el futuro se requiere acceso simultáneo multi-dispositivo. |
| **RF-17** | **Insights automáticos mensuales** | Resúmenes automáticos (*"Tu gasto en Restaurante subió 22% frente al mes pasado"*, *"Top 3 comercios del mes"*). |

---

## 3. Requisitos No Funcionales (RNF)

| ID | Categoría | Requisito Medible |
| :--- | :--- | :--- |
| **RNF-01** | **Mobile-First real** | Diseño diseñado primariamente para viewports de `360px` a `430px` de ancho, con controles secundarios `≥ 44px × 44px` y botones/acciones clave `≥ 48px × 48px` (Ley de Fitts), operable con el pulgar y adaptable progresivamente a tablet/desktop (`≥ 768px`). |
| **RNF-02** | **Offline-First (PWA)** | Instalable en pantalla de inicio (Android/iOS). Todas las funciones de registro manual, consulta, tableros y exportación deben funcionar sin conexión a internet. |
| **RNF-03** | **Privacidad y Almacenamiento Local** | Todos los registros y fotos viven en el dispositivo (IndexedDB). Si se usa un proveedor de IA externo para OCR, solo se envía la imagen de esa factura bajo demanda explícita y sin almacenar datos en servidores propios. |
| **RNF-04** | **Optimización de almacenamiento** | Cada foto de factura se comprime automáticamente en cliente (objetivo `≤ 350 KB` en WebP/JPEG, ancho máximo `1400px`) antes de persistirse, mostrando indicador de espacio usado. |
| **RNF-05** | **Rendimiento** | Arranque inicial `< 2.0s` en gama media; registro manual completo en `< 15s`; actualización de tableros con hasta `5.000` movimientos en `< 250ms`. |
| **RNF-06** | **Accesibilidad, Legibilidad y Protección del Trabajo** | Cumplimiento de contraste WCAG AA/AAA conforme a [design.md](../design.md), tipografía tabular (`tabular-nums`) para cifras, soporte para daltonismo combinando siempre color + ícono + texto, tarjeta clara Nivel 3 para lectura prolongada de facturas/pedidos y auto-guardado local de borradores ante interrupciones. |
| **RNF-07** | **Integridad de Datos** | Cálculos financieros en enteros (`amountMinor`), validaciones estrictas de esquema antes de persistir y confirmación explícita en toda acción destructiva. |

---

## 4. Criterios de Aceptación (MVP + Fase 1.5)

### `RF-01` — Registro desde foto de factura
- **Dado** que el usuario está en la app móvil y pulsa `Escanear Factura`,
- **Cuando** toma una foto o selecciona una imagen válida (`JPG`, `PNG`, `WEBP`, `HEIC`),
- **Entonces** la app comprime la imagen a `≤ 350 KB`, ejecuta el adaptador OCR activo y muestra el paso de revisión lado a lado (miniatura ampliable de la factura + campos editables: comercio, fecha, monto total, impuesto opcional, categoría sugerida y grupo), indicando el nivel de confianza de cada campo; el gasto **no** se guarda hasta que el usuario pulse `Guardar Gasto`.
- **Y cuando** el dispositivo está sin conexión o el servicio IA falla,
- **Entonces** la app notifica el fallback sin perder la foto capturada y permite usar el extractor local o completar los campos manualmente.

### `RF-02` — Registro manual rápido
- **Dado** que el usuario abre `Nuevo Gasto`,
- **Cuando** ingresa un monto `> 0`, selecciona un grupo (o deja el predeterminado) y una categoría, y pulsa `Guardar Gasto`,
- **Entonces** el gasto se persiste inmediatamente en IndexedDB, actualiza el resumen del día/mes en `Inicio` y muestra un feedback visual claro con opción rápida de editar o registrar otro.

### `RF-03` — Clasificación por categorías
- **Dado** que el usuario accede a `Gestión → Categorías`,
- **Cuando** crea una categoría (ej. *Empaques Navideños*, alcance `emprendimiento`, color `#38BDF8`),
- **Entonces** aparece inmediatamente disponible al registrar gastos y en los filtros del tablero.
- **Y cuando** archiva una categoría que ya tiene gastos históricos,
- **Entonces** los gastos previos conservan su nombre e historial intactos en estadísticas, pero la categoría deja de ofrecerse en nuevos registros.

### `RF-04` — Grupos de gastos
- **Dado** que el usuario accede a `Gestión → Grupos`,
- **Cuando** crea el grupo *Gastos Navidad* con presupuesto opcional de `$1.500.000` y rango de fechas,
- **Entonces** puede filtrar tanto el listado de movimientos como todo el tablero estadístico exclusivamente por *Gastos Navidad* y ver el porcentaje consumido.

### `RF-05` — Tableros estadísticos
- **Dado** que existen gastos registrados en distintos grupos y categorías,
- **Cuando** el usuario entra a `Tableros` y cambia el filtro a `Mes actual` + grupo `Gastos Emprendimiento`,
- **Entonces** todos los KPIs, la gráfica de distribución por categoría, la serie temporal y el ranking de comercios se recalculan en `< 250ms` mostrando únicamente los datos de ese subconjunto.

### `RF-06` — Presupuestos y alertas
- **Dado** un grupo o categoría con presupuesto definido `P`,
- **Cuando** el gasto acumulado del periodo alcanza entre `75%` y `99%` de `P`, el indicador se muestra en ámbar (`#F59E0B`); cuando alcanza o supera `100%` de `P`, se muestra en rojo (`#EF4444`) con el monto excedido explícito.

### `RF-07` — División de factura (*Split*)
- **Dado** una compra total de `$120.000` con una sola foto de factura,
- **Cuando** el usuario activa `Dividir gasto` y asigna `$80.000` a `(Gastos Emprendimiento / Insumos)` y `$40.000` a `(Gastos Personales / Mercado)`,
- **Entonces** el botón `Guardar` solo se habilita cuando la suma de las asignaciones equivale exactamente al total (`$120.000`), y cada grupo refleja únicamente su porción correspondiente en los tableros sin duplicar el monto total global.

### `RF-08`, `RF-09` y `RF-10` — Métodos de pago, búsqueda y exportación/respaldo
- **Dado** un historial de movimientos, pedidos y pagos con comprobantes adjuntos,
- **Cuando** el usuario filtra por método de pago o busca por comercio/cliente y pulsa `Exportar CSV`, se descarga un archivo `.csv` con codificación UTF-8 (BOM para Excel) respetando los filtros activos (movimientos, pedidos, pagos o resumen P&L).
- **Y cuando** pulsa `Crear Respaldo JSON` y luego `Restaurar Respaldo` en un navegador limpio, todos los grupos, categorías, gastos, pedidos, pagos, presupuestos y comprobantes adjuntos quedan restaurados íntegramente.

### `RF-18` — Registro y gestión de pedidos
- **Dado** que el usuario abre la pestaña `Pedidos` y pulsa `Nuevo Pedido`,
- **Cuando** ingresa cliente, detalle o ítems, monto total (`> 0`), fecha de entrega y grupo (*Gastos Emprendimiento* o *Gastos Navidad*), y pulsa `Guardar Pedido`,
- **Entonces** el pedido queda creado con estado operativo `Pendiente`, estado de pago `Sin pagar` y saldo pendiente igual al monto total.
- **Y cuando** el usuario avanza el pedido en su detalle (`Pendiente → En preparación → Entregado`) o lo marca `Cancelado`, el estado se actualiza inmediatamente y los pedidos cancelados dejan de sumar en Ventas Totales y Cartera por Cobrar.

### `RF-19` — Registro de pagos y abonos de pedidos
- **Dado** un pedido activo con total de `$150.000` y saldo pendiente de `$150.000`,
- **Cuando** el usuario registra un anticipo de `$60.000` por transferencia (con captura opcional del comprobante),
- **Entonces** el pedido pasa automáticamente a estado de pago `Abonado`, muestra `$60.000` cobrados y `$90.000` de saldo pendiente en `JetBrains Mono`.
- **Y cuando** registra posteriormente un segundo pago de `$90.000`, el estado cambia a `Pagado` y el saldo pendiente queda en `$0`.
- **Y cuando** un pago es marcado como `Reembolsado`, deja de contar en el total cobrado y recalcula el saldo pendiente.

### `RF-20` — Cruce de Ganancias y Pérdidas (P&L)
- **Dado** que en un mes hay `$850.000` en pagos de pedidos confirmados (`OrderPayment`), `$1.000.000` en ventas de pedidos activos y `$520.000` en gastos del grupo *Gastos Emprendimiento* (además de `$300.000` en *Gastos Personales*),
- **Cuando** el usuario abre `Tableros → Ganancias y Pérdidas (P&L)` con el filtro por defecto (`Negocio / Emprendimiento`),
- **Entonces** los gastos personales quedan excluidos del cálculo y el tablero muestra: **Ingresos Cobrados** `$850.000`, **Gastos Operativos** `$520.000`, **Ganancia de Caja** `+$330.000` (en verde `#10B981`, margen `38,8%`), **Cartera por Cobrar** `$150.000` y **Resultado Proyectado** `+$480.000`.
- **Y cuando** los gastos operativos superan a los ingresos cobrados, la tarjeta de resultado resalta la **Pérdida** en rojo (`#EF4444`) con signo negativo explícito.
- **Y cuando** un gasto se vincula directamente a un pedido (`orderId`), el detalle de ese pedido muestra su margen directo sin duplicar ese gasto en el total del P&L mensual.

### `RF-21` — Sincronización de pedidos con Google Sheets
- **Dado** que la app tiene configurada `<APPS_SCRIPT_WEB_APP_URL>` y `<FINANCE_API_TOKEN>`,
- **Cuando** el usuario pulsa `↻ Sincronizar` en `Pedidos` (o abre la app con conexión),
- **Entonces** la app envía una petición `POST` (`Content-Type: text/plain;charset=utf-8`) con el token en el cuerpo JSON, importa los pedidos web de `Pedidos` y `Detalle_Pedidos` sin duplicar órdenes ya existentes con el mismo `QG-YYYYMMDD-XXXXXXXX`, y preserva los abonos e historial local registrados en la app.
- **Y cuando** el token es inválido, muestra un mensaje claro en lenguaje humano sin borrar los pedidos ya guardados en IndexedDB; **y cuando** no hay internet, opera sin bloqueo sobre la caché local y encola actualizaciones pendientes.
- **Y cuando** el usuario cancela un pedido con *write-back* activo, escribe exactamente `'Cancelado'` en la columna `Estado` de `Pedidos` para mantener sincronizado el cupo diario del sitio web.
