# Design System & Arquitectura de Información — Protocolo Horizonte

## 1. Dirección Estética: *Executive Cyber Command*
* **Dark Mode Ejecutivo (WCAG AA/AAA):** Superficies oscuras de alto contraste sin estética arcade ni ruido visual innecesario.
* **Tokens Cromáticos:**
  * Fondo principal: `#0B1120` (`--bg-main`)
  * Tarjetas / contenedores: `#111827` (`--bg-card`) y `#1E293B` (`--bg-elevated`)
  * Inputs y sub-bloques: `#0F172A` (`--bg-input`)
  * Acento principal: Cian Ejecutivo `#38BDF8` (`--brand-accent`)
  * Estados semánticos: Éxito / OK `#10B981`, Revisión / Pista `#F59E0B`, Alerta / Error `#EF4444`
  * Excepción intencional de legibilidad (Nivel 3): Tarjetas de lectura prolongada en papel digital claro (`#F8FAFC` / `#0F172A`).
* **Tipografía:** `Inter` para interfaz y `JetBrains Mono` (`tabular-nums`) para relojes, cifras financieras, volumen de fuga, códigos y tramas.
* **Objetivos táctiles y ritmo:** Botones táctiles `≥ 44px` en móvil, `≥ 36px` en consola de escritorio, espaciado modular de `8px`.

---

## 2. Principios de Arquitectura de Información y Usabilidad

Estos principios aplican transversalmente a todas las visuales (**Configuración / Inicio**, **Base de Control**, **Modo Proyección** y **Jugadores**):

### P1. Separación de Contextos (Operación vs. Gestión vs. Configuración)
* La atención del facilitador durante el simulacro vivo debe centrarse exclusivamente en validar respuestas y conducir las fases.
* La gestión administrativa de equipos/participantes y los parámetros técnicos (tasas, presets de reloj, credenciales Supabase, reinicio) viven en pestañas dedicadas (`Validación en Vivo` | `Equipos` | `Configuración`) para evitar sobrecarga cognitiva.

### P2. Jerarquía de Acciones Explícita
* Máximo **1–2 acciones primarias** destacadas por tarjeta (`✓ Aprobar OK` y `✗ Incorrecto`).
* Las acciones de apoyo o excepción (`Pista 1`, `Pista 2`, `Mensaje`, `Avance manual`) se agrupan en una barra secundaria subordinada con menor peso visual.
* Las acciones destructivas (`Eliminar equipo`, `Reiniciar Simulacro`, `Reiniciar Todo`) se aíslan en zona de riesgo y exigen confirmación explícita.

### P3. Navegación Persistente y Sin Callejones Sin Salida
* Ninguna vista atrapa al usuario: **Base de Control**, **Modo Proyección** y **Jugadores** ofrecen un enlace/botón visible **`← Inicio`** en su barra superior para regresar a la pantalla de **Inicio y Configuración**, preservando el código de sesión activo (`?session=<CODE>`).
* Desde la pantalla de **Inicio y Configuración**, el operador puede editar el código de sesión, abrir la configuración de Supabase Realtime y lanzar cualquiera de los 3 frentes en un clic.

### P4. Etiquetas Explícitas y Comparativa Escaneable
* Todo campo numérico o de configuración muestra etiqueta visible sobre el input y unidades explícitas (`USD / seg`, `MB / seg`) junto con texto de ayuda.
* Las tarjetas de validación comparan lado a lado **Respuesta recibida** vs. **Referencia esperada** para decidir `OK` o `Incorrecto` en menos de 2 segundos.
* El control del simulacro presenta un **stepper secuencial guiado** (`1. Lobby → 2. Detonante → 3. Crisis Activa → 4. Nivel 4 Torre → 5. Cierre OK`) con un botón directo para avanzar a la **siguiente fase**.


## Buenas prácticas de UX, UI, interacción y movimiento

### Usabilidad UX (10 heurísticas de Jakob Nielsen)

Pautas generales para evaluar y diseñar la interfaz:

1. **Visibilidad del estado del sistema:** mantener siempre informado al usuario sobre lo que está sucediendo mediante retroalimentación clara y en un tiempo razonable (ej. estados de carga, cambios en el carrito, envío en curso y confirmación).
2. **Relación entre el sistema y el mundo real:** hablar el idioma del usuario con palabras, frases y conceptos familiares en lugar de términos técnicos o internos de la base de datos, presentando la información en un orden natural y lógico.
3. **Control y libertad del usuario:** ofrecer salidas claras para abandonar estados no deseados sin diálogos prolongados (ej. volver al menú, editar cantidades o eliminar líneas del pedido) y apoyar la reversión de acciones.
4. **Consistencia y estándares:** usar de forma uniforme términos, etiquetas, estilos y comportamientos para que el usuario no tenga que preguntarse si palabras o acciones distintas significan lo mismo; seguir las convenciones web esperadas.
5. **Prevención de errores:** diseñar para evitar problemas antes de que ocurran, restringiendo opciones inválidas (ej. bloquear fechas no habilitadas o agotadas en el calendario) y validando datos clave antes de comprometer la acción.
6. **Reconocimiento antes que recuerdo:** minimizar la carga de memoria haciendo visibles objetos, acciones, opciones e instrucciones relevantes en el momento y lugar donde se necesitan.
7. **Flexibilidad y eficiencia de uso:** facilitar interacciones ágiles (como navegación directa por teclado o flujos cortos) para usuarios recurrentes sin complicar la experiencia de quien visita por primera vez.
8. **Estética y diseño minimalista:** evitar diálogos o pantallas con información irrelevante o innecesaria; cada elemento adicional compite con lo importante y reduce su visibilidad.
9. **Ayudar a reconocer, diagnosticar y recuperarse de errores:** expresar los mensajes en lenguaje sencillo (sin códigos técnicos), indicar con precisión qué ocurrió y sugerir una solución constructiva.
10. **Ayuda y documentación:** aunque la interfaz debe poder usarse sin manuales, cuando se incluya ayuda contextual debe ser fácil de localizar, breve, centrada en la tarea del usuario y con indicaciones concretas.

### Arquitectura de información

Se estructura sobre cuatro componentes principales:

- **Sistemas de organización:** esquemas mediante los cuales se agrupa y clasifica el contenido:
  - *Jerárquicos:* estructura en árbol (ej. categorías y subcategorías).
  - *Secuenciales:* ruta lineal paso a paso (ej. catálogo → carrito y formulario → confirmación).
  - *Matriciales:* múltiples caminos para llegar al contenido (ej. filtros por categoría o atributos).
- **Sistemas de etiquetado:** nombres, etiquetas y títulos usados en navegación, botones, enlaces y secciones, redactados de forma clara y coherente.
- **Sistemas de navegación:** herramientas que permiten desplazarse por el sitio (encabezado, acceso al carrito, botones de regreso y pie de página).
- **Sistemas de búsqueda:** herramientas de consulta directa cuando el catálogo o contenido requiera búsqueda por texto y presentación de resultados.

### Patrones de lectura

- **Patrón en F:** habitual en pantallas con mayor densidad informativa. La lectura sigue dos barridos horizontales superiores (de izquierda a derecha) y un escaneo vertical por el margen izquierdo buscando títulos, listas o destacados.
  - *Implicación en UI:* ubicar la información crucial (títulos, palabras clave y acciones principales) en las primeras líneas y en el costado izquierdo.
- **Patrón en Z:** habitual en páginas más visuales y orientadas a la acción (como portadas o landing pages). La mirada recorre la parte superior de izquierda a derecha, baja en diagonal hacia la esquina inferior izquierda y concluye en la esquina inferior derecha.
  - *Implicación en UI:* reservar la zona inferior derecha o el cierre del recorrido visual para el llamado a la acción (CTA) principal, manteniendo una composición limpia.
- **Patrón de salto o escaneo (*Skimming and Spot-Checking*):** el usuario salta buscando anclas visuales (negritas, viñetas, encabezados y enlaces) para obtener contexto rápido.
  - *Implicación en UI:* mantener jerarquía tipográfica clara, listas breves y aire entre bloques para facilitar el escaneo selectivo.

### Principios de diseño UI

- **Equilibrio:** distribución visual estable y armoniosa. Puede ser *simétrico* (distribución uniforme alrededor de un eje central, más formal y ordenada) o *asimétrico* (pesos visuales distintos equilibrados estratégicamente para lograr dinamismo).
- **Contraste:** diferenciación intencional para resaltar elementos clave y guiar la atención mediante **tamaño**, **color**, **forma** y **tipografía**.
- **Alineación:** relación ordenada entre los elementos y el espacio en blanco para mejorar la legibilidad:
  - *Alineación vertical y horizontal:* alinear bordes o ejes centrales entre elementos relacionados.
  - *Alineación de componentes:* cuidar la proporción y alineación óptica de imágenes, tarjetas e íconos de distinto tamaño.
  - *Alineación central:* útil para concentrar la atención en un punto concreto (ej. estados vacíos o confirmaciones).
- **Repetición:** reutilización coherente de patrones visuales, tokens y estilos en toda la interfaz para reforzar identidad y familiaridad.
- **Proximidad:** agrupar cerca los elementos con propósito común para evidenciar su relación, crear subconjuntos jerárquicos, reducir el ruido visual y disminuir la carga cognitiva.
- **Jerarquía visual:** ordenar la importancia relativa mediante **tamaño** (de encabezados a textos secundarios), **color** (tono, saturación y luminosidad para distinguir activos, inactivos e interactivos), **espacio en blanco** (aislar un elemento para destacarlo) y **alineación** (romperla solo de forma estratégica cuando se quiera enfatizar algo puntual).
- **Espacio en blanco:** el área vacía es parte activa de la composición:
  - *Espacio activo:* colocado deliberadamente para separar bloques, generar contraste y guiar la lectura.
  - *Espacio pasivo:* márgenes naturales que aportan calma y evitan saturación.
  - *Macro-espacios:* áreas amplias entre secciones completas para dar respiro y foco.
  - *Micro-espacios:* separaciones sutiles entre etiquetas, campos, tarjetas y controles para mantener claridad individual.

### Diseño de interacción (principios de Bruce Tognazzini)

- **Autonomía del usuario:** el usuario conserva el control; las acciones deben ser iniciadas por él y contar siempre con una salida clara para retroceder o cancelar.
- **Anticipación:** ofrecer de forma proactiva la información y recursos necesarios en el contexto actual sin obligar a buscarlos aparte.
- **Consistencia:** mantener lenguaje, interacciones y comportamiento predecibles en todo el sitio para transferir aprendizaje entre pantallas.
- **Ley de Fitts:** el tiempo para alcanzar un objetivo depende de su distancia y tamaño; los botones y acciones clave deben ser amplios (mínimo 48 × 48 px) y ubicarse cerca de donde se necesitan.
- **Feedback:** responder de inmediato a toda acción del usuario; si una operación toma tiempo, mostrar un indicador de progreso claro.
- **Modelo mental del usuario:** alinear la interfaz con las expectativas del mundo real sin obligar a aprender reglas artificiales.
- **Protección del trabajo del usuario:** prevenir la pérdida accidental de avances mediante conservación del borrador, preservación del carrito ante errores y validaciones claras.
- **Legibilidad y claridad:** asegurar que textos, gráficos y controles sean comprensibles a primera vista, incluyendo soporte para daltonismo mediante formas, etiquetas o subrayados/tachados además del color.

### Experiencia en movimiento (12 principios)

1. **Suavizado (*Easing*):** usar curvas de aceleración y desaceleración naturales en lugar de movimientos lineales rígidos.
2. **Compensación y retraso (*Offset & Delay*):** escalonar sutilmente la entrada de elementos relacionados para aclarar su jerarquía sin hacer esperar al usuario.
3. **Parentesco (*Parenting*):** vincular propiedades entre elementos dependientes para comunicar relación causa–efecto.
4. **Transformación (*Transformation*):** transicionar estados de un mismo elemento de forma continua cuando cambie su rol o forma.
5. **Cambio de valor (*Value Change*):** animar de manera comprensible cambios numéricos o de estado cuando aporten contexto útil.
6. **Enmascaramiento (*Masking*):** revelar u ocultar contenido mediante recortes o contenedores con intención narrativa o funcional.
7. **Clonación (*Cloning*):** dividir o derivar elementos visuales desde un origen común para mostrar continuidad.
8. **Superposición (*Overlay*):** organizar planos en profundidad (tarjetas, barras flotantes, modales) manteniendo clara la relación espacial.
9. **Parallax:** diferenciar sutilmente velocidades de planos cuando ayude a dar profundidad sin marear ni distraer.
10. **Oscurecimiento (*Obscuration*):** atenuar el fondo (scrim o desenfoque suave) al presentar capas superpuestas para enfocar la atención.
11. **Dimensionalidad:** reforzar mediante sombras y planos la sensación táctil y física de los elementos interactivos.
12. **Dolly & Zoom:** acercar o encuadrar detalles de manera suave para guiar el foco visual hacia un punto específico.