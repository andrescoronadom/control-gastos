# 06 — Análisis Comparativo (Gap Analysis) y Especificación de Producto v2

> **Proyecto:** Control de Gastos — Personal & Emprendimiento  
> **Documento:** `06-v2-gap-analysis-and-product-spec.md` · **Estado:** `Aprobado (IA v2 definida)`  
> **Insumo:** Análisis de **15 pantallas** de referencia (10 operativas + 5 de Perfil) y depuración de arquitectura de información v2 acordada con el usuario  
> **Referencia base:** [01-product-spec.md](./01-product-spec.md) y [design.md](../design.md)

---

## 1. Resumen Ejecutivo

La aplicación actual (**Fases 0–6 completas**) resuelve con solidez la operación de gastos personales/emprendimiento, escaneo de facturas por foto (`Gemini Vision` + `Tesseract`), división entre grupos (*Split*), pedidos comerciales con abonos y discriminación de domicilio, sincronización con Google Sheets y sincronización bidireccional en la nube con Supabase.

Al analizar las **15 pantallas de referencia** aportadas por el usuario (10 pantallas operativas + 5 de la sección *Perfil*) y depurar el árbol definitivo de **Arquitectura de Información v2**, emergen capacidades complementarias de alto impacto en uso diario (especialmente en **finanzas personales**, **fricción cero al capturar**, **calendario visual**, **ingresos + ahorro**, **proyección en cuotas** y **gestión/perfil personalizada**). Este documento formaliza la brecha funcional aprobada y especifica los requisitos **`RF-22` a `RF-34`** y **`RNF-08` a `RNF-11`** antes de implementar las Fases 7–12.

---

## 2. Matriz de Análisis Comparativo (App de Referencia vs. Estado Actual)

| # | Hallazgo en Capturas de Referencia | Estado Actual en Control de Gastos (Fases 0–6) | Brecha / Oportunidad Detectada | Requisito SDD v2 |
| :---: | :--- | :--- | :--- | :---: |
| **1** | **Modal unificado `Gasto \| Ingreso` + `Nuevo ingreso`**: monto hero, divisa, `"¿De qué es?"` con chips (`Sueldo`, `Freelance`), fecha, **`Ahorro de este ingreso (Porcentaje ↔ Monto)`** y switch **`Repetir`**. | Solo existen ingresos por **Pedidos** (`OrderPayment` en `OrdersPage`). `RF-14` estaba listado como Fase 2 pero no se ha implementado. | Falta registrar ingresos generales/personales (sueldo, freelance, ventas sin orden, aportes), apartar porcentaje/monto de ahorro y programarlos como recurrentes. | **`RF-22`**, **`RF-29`** |
| **2** | **Grilla visual de categorías + `+ Nueva` inline** al crear gasto (pregunta `"¿En qué gastaste?"`). | Ya existen chips de categoría en `ManualExpensePage` y paso 3 de OCR, pero crear una categoría obliga a salir a `Gestión`. | Permitir crear una categoría rápida (`+ Nueva`) directamente desde el formulario sin perder el borrador del gasto y ofrecer selector visual en grilla. | **`RF-23`** |
| **3** | **Menú multimodal `+ Agregar`**: `Por voz o escribiendo`, `Foto del ticket`, `Resumen de la tarjeta (PDF)` y `A mano (gasto o ingreso)`. | Existen `Escanear Factura` (foto/galería/cámara integrada) y `Registro Manual` en `Inicio`. No hay menú unificado, ni voz/texto natural, ni importación PDF. | Concentrar todas las entradas en un lanzador rápido `+ Agregar` e incorporar **Texto/Voz** e **Importación PDF**. | **`RF-23`**, **`RF-24`**, **`RF-25`** |
| **4** | **Asistente conversacional (`TrancAI`)**: barra unificada de texto/adjuntar/cámara/micrófono, sugerencias rápidas (`Lo que más anotas`, ej. `"tv 600.000 en 12 cuotas"`) y consultas rápidas (*Gastos del mes*, *Vs. mes pasado*, *Presupuestos*). | No existe interfaz de captura por lenguaje natural ni consultas rápidas en formato asistente. | Crear entrada por texto/voz con parser determinista offline (+ Gemini opcional si hay clave) y chips de consulta instantánea sobre datos locales. | **`RF-24`**, **`RF-28`**, **`RF-30`** |
| **5** | **Pestaña `Ingresos` en `Movimientos`**: KPI `Ingresos del mes`, `Ahorro del mes`, lista de entradas y **dos gráficas de 6 meses** (`Ingresos` y `Ahorro acumulado`). | `Movimientos` solo lista egresos filtrados; los ingresos solo se ven en `Pedidos` o `Tableros → P&L`. | Incorporar la sub-vista `Ingresos` en `Movimientos` con métricas de ingresos no ligados a pedidos, ahorro apartado y tendencia de 6 meses. | **`RF-22`** |
| **6** | **Pestaña `Calendario` en `Movimientos`**: navegador `< Diciembre 2026 >`, grilla mensual `L M X J V S D`, puntos verdes/rojos por día y detalle inferior al tocar un día + acceso rápido a recurrentes (`⇄`). | `Movimientos` solo tiene listado agrupado por día con chips `7d | Mes | Mes ant. | Año`. | Añadir navegador mensual `< Mes Año >`, vista `Calendario` con indicadores por día y filtro instantáneo al tocar una fecha. | **`RF-26`** |
| **7** | **Pestaña `Lista` unificada** mostrando **Ingresos (`+ $...`)** y **Gastos (`- $...`)** juntos en la línea temporal diaria. | `Movimientos` únicamente muestra gastos (`ExpenseRow`). | Mostrar flujo unificado de entradas (`Income` y/o `OrderPayment` opcional) y salidas (`Expense`) en `Lista` con distinción por signo, ícono y color. | **`RF-26`** |
| **8** | **Inicio renovado**: saludo + nombre, Hero **`Balance del mes`** (`Ingresos - Gastos` con sub-resumen desplegable), **Modo Privacidad (`👁`)**, `+ Fijar categoría` y estado vacío accionable. | `Inicio` muestra solo `Gasto del mes actual`, tarjetas `Personal / Emprendimiento`, `Pulso emprendimiento`, 4 acciones rápidas y últimos 5 gastos. | Evolucionar `Inicio` hacia una pantalla más limpia centrada en **Balance del mes** (sin sub-tarjetas redundantes en Hero), ocultar/mostrar cifras sensibles con 1 toque, fijar categorías clave y mejorar el estado vacío. | **`RF-27`** |
| **9** | **Resumen / Tableros ampliados**: selector **`Pagado \| Consumido`**, **`Presupuestos y metas`** (metas de ahorro), donut `Por categoría` y bloque **`Por medio de pago`**. | `DashboardPage` tiene donut/barras por categoría, tendencia, presupuestos y P&L; no distingue `Pagado vs. Consumido` (cuotas), no desglosa por medio de pago ni gestiona metas de ahorro. | Añadir metas de ahorro vinculadas a ingresos y gestionables desde Tableros, tarjeta **`Por medio de pago`**, soporte de compras en cuotas y conmutador **`Pagado | Consumido`**. | **`RF-29`**, **`RF-30`** |
| **10** | **Inicio configurable del mes e importación Excel/CSV**. | `RF-10` exporta/respalda CSV y JSON propios; los meses son siempre calendario `1..fin de mes`. | Permitir configurar el **día de corte mensual** (ej. día 1, 15 o 25 según quincena/nómina) e importar CSV externos desde `Perfil`. | **`RF-31`** |
| **11** | **Hub `Perfil & Gestión`** (avatar en header): tarjeta de perfil, accesos rápidos con contadores (`Categorías` grilla 3 cols + `+ Nueva`, `Medios de pago`, `Recurrentes`) y preferencia **`Inicio: Ambos \| Solo gastos \| Solo ingresos`**. | `ManagementPage` usa pestañas horizontales `Grupos \| Categorías \| Presupuestos \| Fijos \| Config` ocupando el 5.º espacio de la barra inferior. | Mover `Perfil & Gestión` al avatar superior derecho (liberando el centro de la barra para `+ Agregar`), añadir grilla visual de categorías con conteo real (`N gastos` / `Sin gastos`) y preferencia de `Inicio`. | **`RF-32`** |
| **12** | **`Medios de pago` personalizables** (*Débito, efectivo y transferencias* y *Crédito `cuotas`* + `+ Nuevo`) y **Etiquetas (`#`)**. | Existen 5 valores fijos en `PaymentMethod`; `Expense.tags` existe en modelo (`RF-13`) sin pantalla dedicada. | Permitir crear/editar medios de pago propios (`PaymentAccount`) con conteo de movimientos y bandera `cuotas`, además de pantalla CRUD de `Etiquetas (#)`. | **`RF-33`** |
| **13** | **`Apariencia (Oscuro \| Claro \| Sistema)`** y **`Notificaciones / Recordatorios`**. | Solo existe tema claro *Light Fintech Ejecutivo* fijo y sin gestor de recordatorios locales. | Permitir alternar entre tema Claro (`Light Fintech`), Oscuro (`design.md` `#0B1120`) o Sistema y configurar preferencias de recordatorios locales. | **`RF-34`** |

### Alcance Descartado Explícitamente en v2 (Fuera de Implementación)
Por decisión de simplificación del usuario al estructurar la Arquitectura de Información v2, se **excluyen** del alcance:
- Insignia de racha (`🔥`), tarjeta de *Primeros pasos*, sub-tarjetas `Personal / Emprendimiento` y bloque *Pulso emprendimiento* dentro del Hero de `Inicio`.
- **`Papelera` (`Soft Delete`)**: la eliminación de gastos e ingresos continúa siendo directa con confirmación explícita (`P2`).
- **`Automatizaciones`** (reglas configurables en Perfil) y **Bloqueo biométrico / PIN** (`Ingresá con huella o rostro`).

### Ventajas Diferenciales que Control de Gastos Ya Tiene (y Se Conservan Intactas)
- **Módulo de Pedidos (`RF-18`, `RF-19`)** con anticipos, saldos, reembolsos, discriminación de **domicilio** y comprobantes adjuntos.
- **Sincronización bidireccional con Google Sheets (`RF-21`)** para pedidos web de *Qué Gusto Repostería*.
- **Cruce P&L del emprendimiento (`RF-20`)** aislando gastos personales de la rentabilidad del negocio y permitiendo vincular gastos directos a un pedido.
- **División de factura (*Split*, `RF-07`)** entre grupos y categorías desde una única imagen.
- **Sincronización multi-dispositivo con Supabase (`RF-16`)** vía Google OAuth.

---

## 3. Nuevos Requisitos Funcionales (`RF-22` a `RF-34`)

> Todos los montos continúan almacenándose como enteros en unidad menor (`amountMinor`) y respetando separación estricta de capas (`domain` / `application` / `infrastructure` / `presentation`).

| ID | Requisito | Descripción Funcional Detallada | Prioridad |
| :--- | :--- | :--- | :---: |
| **RF-22** | **Registro de Ingresos, Apartado de Ahorro y Panel `Ingresos`** *(amplía `RF-14`)* | Permitir crear, editar y eliminar ingresos generales (sueldo, freelance, honorarios, aportes de capital o ventas sin orden formal) vinculados a un `groupId`, con monto hero, moneda, fecha, concepto/origen con chips rápidos (*Sueldo*, *Freelance*, *Venta*, *Aporte*), método de cobro, nota y sección opcional colapsable **`Ahorro de este ingreso`** (cálculo bidireccional **Porcentaje `%` ↔ Monto `$`** y asignación a meta `RF-29`) + switch **`Repetir`**. En `Movimientos → Ingresos` mostrar KPI de ingresos del mes, ahorro del mes, listado de entradas y dos gráficas históricas de **6 meses**: *Ingresos mensuales* y *Ahorro acumulado*. | **Alta** |
| **RF-23** | **Lanzador Multimodal `+ Agregar` y Creación Inline de Categorías (`+ Nueva`)** | Centralizar el acceso a los 4 métodos de captura desde un menú rápido accesible con el pulgar (`Por voz o escribiendo`, `Foto del ticket`, `PDF / Extracto`, `A mano: Gasto o Ingreso`). Dentro del selector de categorías de `Registro Manual` y `Revisión OCR`, incluir el botón **`+ Nueva`** para crear una categoría (nombre, ícono, color y alcance) en un sheet inline sin abandonar ni perder los datos del formulario actual. | **Alta** |
| **RF-24** | **Entrada por Texto Natural y Dictado por Voz** | Permitir escribir o dictar frases cotidianas en español (ej. *"café 3500"*, *"almuerzo 42000 nequi ayer"*, *"harina 85.000 emprendimiento"*, *"tv 600.000 en 12 cuotas"*, *"sueldo 2.500.000"*). Si el navegador soporta **Web Speech API** (`SpeechRecognition`), capturar voz en español (`es-CO` / `es-419`); si no está disponible (ej. Firefox/iOS Safari restringido), degradar elegantemente al campo de texto con teclado y sugerencias frecuentes. Un parser determinista offline (`NaturalLanguageEntryParser`) —opcionalmente asistido por Gemini cuando exista red y API Key— extrae tipo (`gasto`/`ingreso`), monto, comercio/concepto, fecha, grupo/categoría sugerida, método de pago y cuotas (`N`), presentando siempre una tarjeta de confirmación editable antes de guardar. | **Alta** |
| **RF-25** | **Importación de Facturas y Extractos Bancarios en PDF** | Permitir seleccionar un archivo `.pdf` (extracto/resumen de tarjeta, factura electrónica o comprobante bancario) y procesarlo **100% en el navegador** mediante lectura de texto PDF (y fallback a renderizado de página + OCR si es PDF escaneado). Detectar automáticamente si el PDF contiene: (a) un **comprobante único** (llevándolo al flujo de revisión de 1 gasto) o (b) un **listado tabular de movimientos** (mostrando una tabla de revisión donde el usuario puede activar/desactivar filas, asignar grupo/categoría en lote, marcar alertas de posibles duplicados según `RF-12` y confirmar en un clic). Debe informar claramente si un PDF está protegido con contraseña o sin texto seleccionable. | **Media-Alta** |
| **RF-26** | **Navegador Mensual y Sub-Vistas `Lista \| Calendario \| Ingresos` en `Movimientos`** | Incorporar en `Movimientos` un navegador mensual directo (`< Mes Año >` con retorno rápido a `Mes actual`) y un control segmentado de 3 vistas: **1) `Lista`**: línea temporal diaria unificada que muestra egresos (`- $...`) e ingresos (`+ $...`) ordenados por fecha y respetando el filtro de grupo/categoría/método/etiqueta/búsqueda; **2) `Calendario`**: grilla mensual de lunes a domingo (`L M X J V S D`) con indicadores accesibles por día (puntos/marcadores verde ingreso y rojo gasto con etiquetas para lector de pantalla) y listado inferior filtrado al día seleccionado (resaltando el día actual); **3) `Ingresos`**: acceso directo al resumen de entradas y ahorro (`RF-22`). Incluir botón `⇄ Recurrentes` en el encabezado y acciones directas `Editar \| Eliminar` en el detalle de cada movimiento. | **Alta** |
| **RF-27** | **`Inicio` Renovado: Balance del Mes, Modo Privacidad y Categorías Fijadas** | Evolucionar `Inicio` con jerarquía simplificada y separación por grupo (`Todos`, `Personal`, `Emprendimiento`, etc.): **a)** Header superior con saludo + nombre de usuario, **Modo Privacidad (`👁`)** persistente para ocultar/revelar montos (`$ ••••••`), estado de sincronización en la nube y botón/avatar hacia **`Perfil` (`/perfil`)**; **b)** Selector rápido de Grupo y navegador mensual (`< Mes Año >`); **c)** Tarjeta Hero de **Balance del Mes** (`Ingresos − Gastos`) con sub-resumen desplegable (*Ingresos $X · Gastos $Y*) y barra de presupuesto del grupo activo; **d)** Fila **`+ Fijar categoría`** para monitorear hasta 3 categorías clave directo en `Inicio`; **e)** **Últimos movimientos** filtrados estrictamente por el grupo activo (sin filas en `$ 0`), con estado vacío accionable (`+ Ingreso`, `+ Gasto`, `Por voz o texto`). | **Media-Alta** |
| **RF-28** | **Asistente Rápido de Consultas Locales e Historial de Frecuentes** | Dentro de la pantalla `Por voz o escribiendo`, ofrecer: **1) Chips de consultas instantáneas locales** (*Gastos del mes*, *Este año*, *En qué gasté más*, *Vs. mes pasado*, *Más grandes*, *Presupuestos*) que responden con tarjetas estructuradas calculadas directamente desde IndexedDB (100% offline, latencia `< 100ms`, sin costo de IA); y **2) Lista `"Lo que más anotas"`** generada a partir de comercios/conceptos frecuentes del usuario para repetir un registro en 1 toque. | **Media** |
| **RF-29** | **Metas de Ahorro y Desglose `Por Medio de Pago` en `Tableros`** | Permitir crear y gestionar **Metas de ahorro** (`SavingsGoal`: nombre, monto objetivo, fecha límite opcional, ícono/color y grupo asociado) directamente desde `Tableros` y vincularlas al ahorro apartado en cada ingreso (`RF-22`) o mediante aportes manuales para visualizar progreso (`%` y faltante). Además, agregar en `Tableros → Análisis de Gastos` la tarjeta **`Por medio de pago / cuenta`** con participación porcentual y monto total por cada método o cuenta propia. | **Media** |
| **RF-30** | **Compras en Cuotas y Conmutador `Pagado \| Consumido` en `Tableros`** | Al registrar un gasto con tarjeta de crédito (o vía texto `"tv 600.000 en 12 cuotas"`), permitir especificar opcionalmente `installmentCount` (`2..60` cuotas), calculando el valor mensual de la cuota y generando/proyectando la serie de cuotas en los meses futuros correspondientes. En `Tableros`, agregar el conmutador **`Pagado | Consumido`**: **Consumido** refleja el monto total comprometido el día de la compra (flujo económico total), mientras **Pagado** refleja el flujo de caja efectivamente erogado en cada mes (cuotas del mes + gastos de contado). | **Media** |
| **RF-31** | **Inicio Configurable de Ciclo Mensual e Importación CSV/Excel** | Permitir configurar en `Perfil → Preferencias` el **día de inicio del mes financiero** (`monthStartDay`: `1..28`, por defecto `1`) para usuarios que operan su presupuesto por quincena o fecha de pago (ej. del 15 al 14), ajustando el cálculo de `"Mes actual"` cuando el usuario elija ciclo personalizado. Además, agregar un importador guiado de archivos `.csv` (mapeo simple de columnas fecha, descripción y monto) dentro de `Perfil → Importar datos` junto al respaldo JSON existente (`RF-10`). | **Baja-Media** |
| **RF-32** | **Hub `Perfil & Gestión`, Categorías en Grilla y Preferencias de `Inicio`** | Evolucionar `Gestión` hacia **`Perfil & Gestión`** (`/perfil`, alias `/gestion`) accesible desde el avatar superior de `Inicio` y en sidebar desktop: tarjeta de perfil/cuenta Google, accesos rápidos con contadores en vivo (*Categorías*, *Medios de pago*, *Recurrentes*) y bloques ordenados (*Organización*, *Personalización*, *Integraciones y Datos*, *Seguridad y Cuenta*). La sub-vista `Categorías` pasa a grilla de 3 columnas mostrando el conteo real de movimientos (`N gastos` / `Sin gastos`) y tarjeta punteada `+ Nueva`. Dentro de `Preferencias`, incluir selector **`Inicio: Ambos \| Solo gastos \| Solo ingresos`** y grupo por defecto. | **Media-Alta** |
| **RF-33** | **Medios de Pago Personalizables (`PaymentAccount`) y Gestión de Etiquetas (`#`)** | Permitir crear, editar y archivar medios de pago propios desde `Perfil → Medios de pago` (`+ Nuevo`), agrupados en dos bloques: **Débito, efectivo y transferencias** (ej. *Efectivo*, *Nequi*, *Daviplata*, *Bancolombia*) y **Crédito** con etiqueta `cuotas` (ej. *Visa*, *Nu Crédito*, *Crédito*, con día de corte/pago opcional). Cada medio muestra el conteo de movimientos asociados y hereda un `baseMethod` (`PaymentMethod`) para mantener compatibilidad con `Pedidos`, CSV y Google Sheets. Incorporar además sub-vista dedicada **`Etiquetas (#)`** (`RF-13`) con creación, renombrado, conteo de usos y filtro hacia `Movimientos`. | **Media-Alta** |
| **RF-34** | **Apariencia (`Oscuro \| Claro \| Sistema`) y Recordatorios Locales** | Permitir elegir en `Perfil → Apariencia` entre **Claro** (paleta *Light Fintech* vigente), **Oscuro** (paleta *Executive Cyber Command* `#0B1120` de [design.md](../design.md)) o **Sistema** (`prefers-color-scheme`). Añadir en *Seguridad y Cuenta* configuración de **Notificaciones / Recordatorios** locales (vencimientos de fijos y alertas de presupuesto) junto a `Cerrar sesión` y versión de la app. | **Media** |

---

## 4. Requisitos No Funcionales Adicionales (`RNF-08` a `RNF-11`)

| ID | Categoría | Requisito Medible |
| :--- | :--- | :--- |
| **RNF-08** | **Privacidad y Procesamiento Local en Voz/PDF** | La lectura de archivos PDF (`RF-25`), el cálculo de consultas del asistente (`RF-28`) y el parser base de lenguaje natural (`RF-24`) se ejecutan localmente en el navegador sin enviar extractos bancarios completos a servidores de terceros. Si el usuario habilita asistencia Gemini en lenguaje natural, solo se envía la frase corta ingresada por él. |
| **RNF-09** | **Presupuesto de Bundle y Carga Diferida** | La librería de extracción PDF (`pdfjs-dist`) y el motor OCR offline (`tesseract.js`) se cargan bajo demanda mediante `import()` dinámico para no penalizar el tiempo de arranque inicial (`< 2.0s` en `RNF-05`) ni inflar el chunk principal de `Inicio` y `Movimientos`. |
| **RNF-10** | **Compatibilidad Multi-Navegador en Voz y PDF** | La detección de `SpeechRecognition` / `webkitSpeechRecognition` debe ocurrir en tiempo de ejecución sin lanzar errores en iOS Safari, Firefox o Android WebView restringidos; ante ausencia de soporte o permiso denegado, la captura por texto permanece 100% operativa. |
| **RNF-11** | **Retrocompatibilidad de Persistencia, Backup y Sync** | La migración Dexie `v2 → v3` debe conservar intactos todos los gastos, recibos, pedidos, pagos, grupos, categorías y configuraciones existentes. `JsonBackupService` debe importar respaldos `v1` sin pérdida y exportar `v2` incluyendo `incomes` y `savingsGoals`, replicando nuevas entidades vía `sync_entities` en Supabase (`RF-16`) sin requerir cambios de DDL en Postgres. |

---

## 5. Criterios de Aceptación (`RF-22` a `RF-34`)

### `RF-22` — Ingresos, Ahorro y Panel de 6 Meses
- **Dado** que el usuario abre `Nuevo ingreso` desde `+ Agregar` o `Movimientos → Ingresos`,
- **Cuando** registra un ingreso de `$2.000.000` en grupo `Personal`, concepto `Sueldo` y escribe `10%` en *Ahorro de este ingreso*,
- **Entonces** el campo *Monto de ahorro* se actualiza automáticamente a `$200.000`, permite activar opcionalmente `Repetir`, persiste el registro en Dexie (`incomes`) y refleja `$2.000.000` en `Ingresos del mes` y `$200.000` en `Ahorro del mes` + gráfica de 6 meses.
- **Y cuando** edita el monto de ahorro a `$300.000`, el porcentaje se recalcula automáticamente a `15%`.

### `RF-23` — Lanzador `+ Agregar` y `+ Nueva` Categoría Inline
- **Dado** que el usuario está creando un gasto manual y no encuentra una categoría,
- **Cuando** pulsa `+ Nueva`, escribe `Mascota`, elige ícono/color y confirma,
- **Entonces** la categoría queda guardada en Dexie, se selecciona automáticamente en el formulario sin borrar el monto ni el comercio que ya había escrito.

### `RF-24` — Texto Natural y Dictado por Voz
- **Dado** que el usuario abre `Por voz o escribiendo`,
- **Cuando** dicta o escribe `"almuerzo 38.000 nequi"` y pulsa procesar,
- **Entonces** el sistema muestra la tarjeta de previsualización editable con tipo `Gasto`, monto `$38.000`, comercio/nota `Almuerzo`, método `Transferencia` y categoría sugerida `Restaurante`, guardando únicamente tras confirmar.
- **Y cuando** el dispositivo no soporta Web Speech API o se niega el permiso de micrófono, muestra un aviso claro no bloqueante manteniendo activo el campo de texto.

### `RF-25` — Importación PDF
- **Dado** que el usuario selecciona un extracto o resumen PDF en `Resumen de la tarjeta (PDF)`,
- **Cuando** el parser detecta 8 movimientos en el documento,
- **Entonces** muestra una lista de revisión donde cada fila exhibe fecha, descripción, monto y posible duplicado (`RF-12`), permitiendo desmarcar filas (ej. totales/impagos), asignar grupo/categoría por fila o en lote y guardar únicamente las filas seleccionadas.

### `RF-26` — `Movimientos`: `Lista | Calendario | Ingresos`
- **Dado** que hay gastos e ingresos en diciembre 2026,
- **Cuando** el usuario entra a `Movimientos → Calendario` y toca el día `15`,
- **Entonces** el listado inferior muestra solo los ingresos (`+ $...`) y gastos (`- $...`) del 15 de diciembre, y la celda muestra indicadores visuales + descripción accesible para lectores de pantalla.

### `RF-27` — `Inicio`: Balance del Mes y Modo Privacidad
- **Dado** que el usuario abre `Inicio` con grupo `Personal` donde tiene `$10.000.000` de ingresos y `$450.000` de gastos,
- **Cuando** observa la tarjeta Hero, ve **`Balance del mes: $9.550.000`**; y al tocar el ícono del ojo (`Modo Privacidad`), todos los valores monetarios visibles se enmascaran (`$ ••••••`) hasta volver a tocarlo.

### `RF-28` — Consultas Rápidas Locales
- **Dado** que el usuario está en la vista del asistente rápido offline,
- **Cuando** toca el chip `En qué gasté más`,
- **Entonces** recibe en `< 100ms` el top de categorías del mes actual calculado sobre IndexedDB según el filtro de grupo activo.

### `RF-29` y `RF-30` — Metas de Ahorro, Medio de Pago y Cuotas (`Pagado | Consumido`)
- **Dado** que el usuario registra `"tv 600.000 en 12 cuotas"` con tarjeta de crédito,
- **Cuando** alterna el conmutador de `Tableros` entre **Consumido** y **Pagado**,
- **Entonces** **Consumido** muestra `$600.000` en el mes de compra, mientras **Pagado** muestra `$50.000` correspondientes a la cuota del mes actual, y la tarjeta **`Por medio de pago`** refleja la proporción exacta de *Tarjeta Crédito*.

### `RF-31` — Ciclo Mensual Configurable
- **Dado** que el usuario configura `Día de inicio del mes = 15`,
- **Cuando** la fecha actual es `2026-12-20`, el rango `"Mes actual"` agrupa movimientos desde `2026-12-15` hasta `2027-01-14`.

### `RF-32` y `RF-33` — Hub Perfil, Categorías en Grilla, Medios de Pago y Etiquetas
- **Dado** que el usuario abre `Perfil` desde el avatar superior y entra a `Medios de pago`,
- **Cuando** crea `"Nequi"` (tipo `transfer`) y `"Nu Crédito"` (tipo `credit_card`, habilitado para `cuotas`),
- **Entonces** ambos aparecen agrupados respectivamente bajo *Débito, efectivo y transferencias* y *Crédito (cuotas)* con su conteo de movimientos (`Sin gastos` o `N gastos`) y quedan disponibles al registrar gastos, ingresos o abonos de pedidos.
- **Y cuando** entra a `Perfil → Etiquetas`, puede crear/renombrar etiquetas (`#deducible`, `#reembolsable`) y filtrar `Movimientos` por cualquiera de ellas.

### `RF-34` — Apariencia y Recordatorios
- **Dado** que el usuario entra a `Perfil → Apariencia`,
- **Cuando** selecciona `Oscuro`, toda la interfaz cambia a la paleta `#0B1120` definida en [design.md](../design.md) manteniendo contraste WCAG AA/AAA y persistiendo la preferencia tras recargar la PWA.
