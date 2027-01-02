// Presupuesto de tamaño: falla si el JavaScript de la app crece más de la
// cuenta. Se ejecuta después de `npm run build` (en CI, en cada PR).
//
// - Inicio: lo que descarga la pantalla de inicio, es decir, los scripts que
//   enlaza build/index.html (el resto de la app no hace falta para verla).
// - Editor: el resto del JS, que se descarga en segundo plano (ver App.tsx).
// - Video: lo que solo se descarga para exportar un video (el de un video
//   abierto o el de un lienzo con GIFs) o para usar audio: mediabunny
//   (mediabunny-*.js, con nombre fijo en vite.config.js), el diálogo
//   (VideoExportDialog-*.js), el codificador (encodeVideo-*.js) y la
//   lectura del audio (audioFile-*.js). Va aparte para que Editor siga
//   midiendo lo que tarda en cargar el editor cuando no se usa video.
// - Stickers: lo que solo se descarga con el primer sticker Lottie: el
//   sticker del lienzo (lottieSticker-*.js), la lectura del archivo
//   (lottieFile-*.js) y lottie-web, que va dos veces: en el worker que pinta
//   los stickers (stickerWorker-*.js) y en la página, para cuando no se puede
//   usar un worker (mainThreadSticker-*.js). Cada usuario descarga solo una
//   de las dos, pero aquí se suman. Va aparte por lo mismo que Video.
//
// Se mide comprimido con gzip, como lo envía el servidor. Si un cambio
// necesita de verdad más espacio, se sube el límite aquí, en la misma PR,
// explicando el porqué.
//
// Historial de los límites (Inicio / Editor, en kB):
// - 125 / 130: al crear el presupuesto (medían 117,2 y 122,7).
// - 120 / 140: pinceles Formas, Desenfoque, Caligrafía y Neón (miden 113,6 y
//   132,0). El motor de pinceles pasó del inicio al editor (3,6 kB) y los
//   pinceles añaden 5,7 kB, 1,5 de ellos del filtro Blur de Konva.
// - 120 / 140 / Video 119: edición de video (miden 115,3, 138,2 y 113,4). El
//   límite de Video es lo que mide más un 5 %. Casi todo (111,1 kB) es el
//   codificador: convertir un video (leer MP4, MOV, WebM y MKV, y escribir
//   MP4) usa una parte grande de mediabunny. Sin WebM ni MKV serían 100,1.
// - 120 / 142 / Video 119: GIFs animados (el editor mide 140,1). Animarlos
//   en el lienzo y en la exportación añade 1,2 kB, y elegir imagen o video al
//   exportar un poco más. Cargar el código de exportar bajo demanda no
//   ayuda: solo ahorraba 1 kB al abrir el editor y cada trozo aparte suma.
// - 120 / 142 / Video 119 / Stickers 59: stickers Lottie (miden 118,7, 141,2,
//   114,0 y 56,5). El límite de Stickers es lo que mide más un 5 %; casi todo
//   es lottie-web en su versión "light" para canvas (54,5 kB).
// - 120 / 144 / Video 119 / Stickers 59: la ayuda «¿Qué puedo insertar?»
//   (el editor mide 142,4). Sus textos, el icono y el separador del menú
//   suman 1 kB; cargarla bajo demanda no ayuda (seguiría contando en Editor).
// - 120 / 146 / Video 119 / Stickers 59: la vista previa del texto en «Fuente
//   y estilo» (el editor mide 144,4). Su lienzo de Konva, la elección del
//   fondo y la colocación suman 1,6 kB.
// - 120 / 147 / Video 119 / Stickers 59: el editor de texto no queda debajo
//   del teclado del móvil y hay transición entre el texto y su editor (el
//   editor mide 146,8). Saber qué se ve con el teclado (visualViewport) y
//   colocar el editor suman 0,4 kB; la transición, 0,6 kB.
// - 120 / 148 / Video 119 / Stickers 59: los hooks del lienzo (el editor
//   mide 147,1). Repartir EditorStage en hooks (usePaintRasters,
//   useBackdropCanvas, useBackgroundBlur) suma 0,2 kB: los nombres de las
//   opciones y de lo que devuelven no se acortan al minificar.
// - 120 / 149 / Video 119 / Stickers 59: la barra de Texto y el slider de
//   tamaño se usan mientras se escribe (el editor mide 148,3). Saber qué
//   controles no terminan la edición (TextEditingControls) y escuchar el foco
//   y los toques fuera suman 0,3 kB; que la vista previa muestre lo escrito
//   (textDraftStore) y que el editor crezca con el tamaño, 0,1 kB.
// - 121 / 150 / Video 119 / Stickers 59: la rama fix/editor-issues (miden
//   120,3 y 149,2): pausar stickers y GIFs, seguir en Texto al terminar de
//   escribir y la transición entre las barras de abajo (FooterToolbar).
//   Inicio ya pasaba de 120 antes de la rama (120,05): su chunk lleva React
//   y el store, que comparte con el editor.
// - 121 / 153 / Video 119 / Stickers 59: el degradado de manchas del panel
//   Fondo (el editor mide 152,9; Inicio no cambia). Suman 3,7 kB: el motor
//   (la caída, el pintado en canvas y en CSS, el grano y las operaciones) y
//   el panel (la vista previa, el editor y 10 presets). Cargar el panel bajo
//   demanda no ayuda (seguiría contando en Editor).
// - 121 / 154 / Video 119 / Stickers 59: las opciones del degradado cónico
//   (el editor mide 153,7; Inicio no cambia). Suman 0,7 kB: repeticiones
//   (0,2), bordes duros con la casilla Checkbox (0,2), cinco presets (0,2)
//   y espejo (0,1).
// - 121 / 155 / Video 119 / Stickers 59: ajustes del panel Fondo y de la
//   lista de fuentes (el editor mide 154,1; Inicio no cambia). Las flechas
//   que siguen la pantalla en la lista de fuentes suman 0,2 kB y centrar la
//   fuente elegida al abrir, 0,1; meter la papelera en GradientStopsBar
//   ahorra 0,05.
// - 121 / 156 / Video 119 / Stickers 59: más ajustes del panel Fondo (el
//   editor mide 155,0; Inicio, 120,5). Los títulos de los grupos de presets,
//   el color en un globo (ColorPopover) y apartar el panel al arrastrar
//   Opacidad o Grano. useActivity va en Inicio (+0,2), porque lo usan los
//   atajos de teclado.
// - 121 / 158 / Video 119 / Stickers 59: el degradado de manchas animado
//   (el editor mide 157,4; Inicio, 120,6). El pintor WebGL con su shader,
//   el movimiento, el lienzo que se mueve y los sliders de animación suman
//   2,2 kB. `isFillAnimated` va solo en su archivo: los selectores están en
//   Inicio, y desde meshMotion.ts arrastraba todo el movimiento (+0,4).
// - 121 / 170 / Video 119 / Stickers 59: los filtros de foto (el editor mide
//   166,5; Inicio, 120,7). Suman 9,1 kB: el motor con el shader WebGL de los
//   siete filtros (4,5; el GLSL son 3,4), la pestaña Filtros (2,5), Comparar,
//   Pausar, Restablecer y Pantalla completa (1,4) y los atajos (0,7). Quitar
//   los comentarios del GLSL al compilar ahorraría 0,6 y pediría un plugin de
//   Vite. El límite deja margen para lo que venga (lo eligió el dueño).
// - 121 / 207 / Video 119 / Stickers 59: ordenar las manchas arrastrándolas
//   con dnd kit (`@dnd-kit/react` 0.5.3, la versión nueva, que eligió el
//   dueño; el editor mide 206,1; Inicio, 120,9). Suma 37,7 kB, casi todo la
//   biblioteca: su DragDropManager carga siempre sus plugins por defecto
//   (autoscroll, feedback, cursor…) y no se quitan con tree-shaking. dnd kit
//   clásico (core + sortable) habría sumado unos 17–19 kB.
// - 121 / 208 / Video 119 / Stickers 59: los arreglos del panel Fondo en
//   fix/edition-issues (el editor mide 207,0). Suman 0,9 kB desde dnd kit:
//   «Restablecer» con su diálogo, que se desactiva sin cambios (isDeepEqual e
//   isSameGradient), «Manchas» aparte en el selector de forma y la opacidad
//   propia de Manchas.
// - 122 / 208 / Video 119 / Stickers 59: bloquear el zoom de pellizco de la
//   página (blockPinchZoom, en main.tsx). Inicio mide 121,0 (+0,1): tiene que
//   cargarse al empezar porque protege toda la app, incluida la de inicio.
// - 122 / 209 / Video 119 / Stickers 59: soltar los archivos insertados que
//   ya no usa el documento ni su historial (el editor mide 208,0; +0,4): el
//   registro de sus URL, la vigilancia del historial y cerrar los GIFs y
//   stickers. No hay imports nuevos: las cachés ya estaban en el editor.
// - 122 / 210 / Video 119 / Stickers 59: las muestras de «Manchas» solo se
//   arrastran en horizontal (el editor mide 209,1; +0,6): el modificador
//   `RestrictToElement` de `@dnd-kit/dom/modifiers`, que ya era dependencia.
// - 122 / 211 / Video 119 / Stickers 59: la caja de fondo de un texto sigue
//   cada línea, como en Instagram (el editor mide 210,9; +1,0): la geometría
//   del contorno y su dibujo (lib/textLineBackground). No hay imports
//   nuevos: Konva y su Label ya estaban en el editor.
// - 122 / 215 / Video 119 / Stickers 59: «Fondo líquido», las cajas de texto
//   que se funden (el editor mide 214,6; +3,7). El shader WebGL 2 (1,2 de
//   GLSL), su pintor, la geometría de las cajas y su forma de Konva, y el
//   botón de la barra de Texto. No hay imports nuevos. Los comentarios del
//   GLSL van fuera del texto del shader (ahorra 0,6).
// - 122 / 216 / Video 119 / Stickers 59: «Fondo líquido» en la barra del
//   elemento, con su aviso sin WebGL 2 (el editor mide 215,4; +0,8). El código
//   nuevo son 0,26 kB sin comprimir; el resto es gzip: al importar
//   `canPaintGooey` desde la barra, el pintor y el shader pasan a ir junto al
//   código de las features (más arriba en el trozo), lejos de la geometría
//   con la que comparten nombres, y se comprimen peor (+0,5). Importarlo
//   desde gooeyShape, que mueve todo el efecto, fue peor (216,0).
// - 122 / 217 / Video 119 / Stickers 59: el fondo líquido funde todos los
//   textos con el efecto, cada caja a su altura (el editor mide 216,1; +0,7):
//   el shader pinta solo la parte de cada caja, el atlas que las pinta todas
//   de una vez y la escena guardada por grupo. No hay imports nuevos.
// - 122 / 218 / Video 119 / Stickers 59: el fondo líquido se calcula una vez
//   por escena (el editor mide 217,1; +1,0): un segundo shader que recorta la
//   parte de cada texto, el framebuffer con dos texturas donde se guarda el
//   cálculo y el alcance de cada caja. No hay imports nuevos.
// - 123 / 218 / Video 119 / Stickers 59: como mucho 8 textos con «Fondo
//   líquido» (el inicio mide 122,0; +0,1). El store, que va en el inicio,
//   lo comprueba en todo lo que puede dárselo (`limitGooeyText`): el
//   botón, un texto nuevo, una copia y volver a poner la caja. No hay
//   imports nuevos.
// - 123 / 220 / Video 119 / Stickers 59: el filtro «Burbujas» (el editor
//   mide 219,0; +1,5): su rama del shader, `placeBubbles` (dónde está cada
//   burbuja), el slider de pasos (×1 a ×3) y sus textos. El inicio no cambia
//   (122,0). No hay imports nuevos (usa `createRandom` y `lerp` de los
//   pinceles, que ya estaban en el editor).
// - 123 / 222 / Video 119 / Stickers 59: el filtro «Luces difusas» (el
//   editor mide 220,8; antes 219,2, +1,6): su rama del shader (con sus
//   comentarios, que van en el texto del GLSL), la entrada del catálogo con
//   sus cinco sliders y sus textos. El inicio no cambia (122,0). No hay
//   imports nuevos.
// - 123 / 224 / Video 119 / Stickers 59: el filtro «Lluvia» (el editor mide
//   222,9; antes 221,3 con los colores de Luces difusas, +1,6): su rama del
//   shader (con sus comentarios), la entrada del catálogo, el slider de
//   dirección (Viento) y la tecla 0. El inicio no cambia (122,0). No hay
//   imports nuevos.
// - 123 / 227 / Video 119 / Stickers 59: el filtro «Nubes» (el editor mide
//   225,7; antes 222,9, +2,8): su rama del shader (los comentarios del GLSL
//   van dentro del texto, así que también cuentan), la entrada del catálogo
//   y el control de opciones «Dónde pasan» (`FilterChoice`, con el
//   `Segmented` que el editor ya tenía). El inicio no cambia (122,0). No hay
//   imports nuevos.
// - 123 / 228 / Video 119 / Stickers 59: la capa del resaltador se monta
//   solo al usarlo (el editor mide 227,2; antes 227,006, ya 6 bytes por
//   encima por los últimos cambios de fix/editor-issues-2; +0,2):
//   `HighlightLayer` y su montaje diferido. El inicio mide 122,6 (+0,07,
//   `selectNeedsHighlightLayer` va con el store). No hay imports nuevos.
// - 124 / 228 / Video 119 / Stickers 59: un aviso junto a la descripción del
//   inicio (exportar como video puede fallar en algunos móviles). El inicio
//   mide 123,0 (antes ~122,6, +0,4): `InfoTooltip`, que antes solo usaba el
//   editor, ahora va en el inicio, con el texto del aviso. Radix Tooltip ya
//   iba allí (`TooltipProvider`, en App.tsx). El editor mide 227,5.
// - 124 / 228 / Video 119 / Stickers 121: los stickers se pintan en workers
//   (Stickers mide 114,8; antes 56,8). lottie-web va ahora dos veces: en el
//   worker (stickerWorker, 56,4) y en la página, para cuando no hay workers
//   (mainThreadSticker, 55,7). Cada usuario descarga solo una. El límite es
//   lo que mide más un 5 %. El editor mide 227,7 (+0,1): `stickerCanvasSize`
//   va en stickerResolution.ts, que ya estaba en el editor.
// - 124 / 229 / Video 119 / Stickers 121: el botón «Contorno» de la barra,
//   el contorno que contrasta con el texto (también con «Color propio») y
//   su icono de ayuda (`labelAction` de `ColorField`). El editor mide 228,1.
// - 125 / 231 / Video 119 / Stickers 121: las novedades (release-notes). El
//   inicio mide 124,4 (antes 123,4, +1,0): el aviso, cuándo sale
//   (seenAnnouncement) y el botón del final. El editor mide 230,2 (antes
//   228,4, +1,8): casi todo es el diálogo con los textos de la lista
//   (ReleaseNotesDialog-*.js, 1,7), que solo se descarga al abrirlo. La
//   lista tiene 3 publicaciones y crecerá hasta 10. No hay imports nuevos.
// - 125 / 234 / Video 119 / Stickers 121: el pincel «Grafito» y su motor de
//   grano (paperGrain, grainCoverage, grainStamp, grainRenderer) y la presión
//   simulada del dedo y del ratón (simulatedPressure). El editor mide 233,3
//   (antes 230,8, +2,5): esos módulos miden 2,7 kB solos. No hay imports
//   nuevos de bibliotecas.
// - 125 / 236 / Video 119 / Stickers 121: el motor de grano pasa a WebGL
//   (grainWebGl, grainShaders, grainDabs, grainTip, grainNoise y el papel
//   nuevo) y sale el de la CPU (grainStamp, grainCoverage). El editor mide
//   235,5 (antes 233,0, +2,5). El inicio, 124,6 (+0,1): los campos nuevos
//   del preset, que ya iba en el inicio (sus valores de serie); el motor no.
// - 125 / 237 / Video 119 / Stickers 121: Grafito usa el relieve de un papel
//   real (grainPapers, paperImage y useBrushPaper: descargarlo, decidir cuál
//   usa el documento y repintar la vista previa al llegar). El editor mide
//   236,1 (antes 235,7, +0,4). El papel es un WebP aparte (~159 kB) que no
//   cuenta aquí: no es JavaScript y solo se descarga al abrir la biblioteca
//   de pinceles. El inicio, 124,6 (+0,1): el campo `paper` del preset.
// - 125 / 238 / Video 119 / Stickers 121: el pincel Acuarela (su paso a
//   color en watercolorShaders, su acumulación con el pigmento en grainWebGl,
//   el preset y su icono). El editor mide 237,3 (antes 236,1, +1,2). No hay
//   imports nuevos de bibliotecas. El inicio, 124,7 (+0,1): el preset nuevo.
// - 125 / 239 / Video 119 / Stickers 121: la acuarela gana manchas claras y
//   oscuras (un ruido en su shader, fijo al documento, con el sitio de cada
//   trazo sacado de su semilla) y fibras del papel (watercolorFibers). El
//   editor mide 238,7 (antes 237,7, +1,0). No hay imports nuevos de
//   bibliotecas.
// - 125 / 240 / Video 119 / Stickers 121: la punta de la acuarela es una gota
//   (su forma en grainTip, con un segundo canal en su textura y su escala en
//   grainDabs) y el borde de la mancha ondula (otro ruido en su shader). El
//   editor mide 239,4 (antes 238,7 con el charco quitado, +0,7). No hay
//   imports nuevos.
// - 125 / 242 / Video 119 / Stickers 121: el motor del mezclador
//   (smudge.ts: arrastra y mezcla lo pintado, sello a sello). El editor mide
//   240,7 (antes 239,8, +0,9). No hay imports nuevos. Se sube a 242 por el
//   pincel «Mezclar con agua» que lo usa (preset, icono, vista previa y
//   trazo en vivo), que va en el commit siguiente. Con el pincel, el editor
//   mide 241,0 (+0,3) e Inicio 124,94 (+0,1: la tabla de los pinceles,
//   presets.ts, ya iba en el chunk del inicio).
// - 125 / 244 / Video 119 / Stickers 121: el motor de tinta pinta también las
//   puntas planas (flatTip.ts) y el trazo en curso por partes (inkSpine.ts,
//   roundTip.ts, pixelRect.ts). El editor mide 242,7 (antes 241,7, +1,0). No
//   hay imports nuevos. Se sube a 244 por las demás mejoras de los pinceles
//   básicos, que van en los commits siguientes.
// - 125 / 245 / Video 119 / Stickers 121: el círculo del tamaño del pincel
//   sale también al arrastrar la barra y con el teclado (brushCursor.ts). El
//   editor mide 244,1 (antes 243,9, +0,2). No hay imports nuevos.
// - 126 / 245 / Video 119 / Stickers 121: «Restablecer» en los ajustes del
//   pincel. Inicio mide 125,01 y ya estaba en 124,96: su chunk lleva el
//   store, con la acción nueva, y la tabla de los pinceles (presets.ts). El
//   editor mide 244,3 (+0,2). No hay imports nuevos.
// - 126 / 246 / Video 119 / Stickers 121: límites del ancho de un texto con
//   las asas laterales (textWidthLimits.ts, textSideHandles.ts). El editor
//   mide 245,2 (antes 244,7, +0,5). No hay imports nuevos. Los límites van
//   aparte de textWidth.ts, que está en el chunk del inicio (lo importa
//   editTextStyle): ahí, Inicio crecía 0,2.
// - 126 / 251 / Video 139 / Stickers 121: audio en la foto y el lienzo. Video
//   mide 132,5 (antes unos 113): mediabunny va ahora en su propio trozo,
//   compartido con la lectura del audio (lib/audio), y crece unos 16 kB con
//   lo que lee MP3, WAV, OGG, FLAC y AAC; quien solo exporta un video
//   también lo descarga. El límite es lo que mide más un 5 %. El editor mide
//   250,4 (antes 245,2, +5,2): el panel Audio, el recortador y el mapa en
//   canvas, la escucha (Web Audio) y la onda. El inicio mide 125,2: lleva el
//   store, con el audio y su historial.
// - 126 / 257 / Video 139 / Stickers 121: la tarjeta de la canción en el
//   lienzo. El editor mide 256,4 (antes 250,9, +5,5): los seis estilos
//   pintados en Canvas 2D (editor/elements/musicCard) y su nodo. No hay
//   imports nuevos. Inicio mide 125,8 (antes 125,3): el store lleva sus
//   acciones y las medidas de cada estilo, para recentrarla al cambiarlo.
//   Cargarla bajo demanda no ayudaría: seguiría contando en Editor.
// - 126 / 259 / Video 139 / Stickers 121: elegir la tarjeta en el panel
//   Audio. El editor mide 258,1 (antes 256,4, +1,7): la fila de estilos y el
//   color (MusicCardPicker), seis iconos de lucide y dos propios, el botón
//   «Estilo de la tarjeta» y dónde sale una tarjeta nueva. No hay imports
//   nuevos.
// - 128 / 263 / Video 139 / Stickers 121: la notificación en el documento y
//   en el lienzo. El editor mide 262,0 (antes 258,3, +3,7): el dibujo de
//   lib/canvasToast (silueta, medidas, colores y animación), su nodo y el
//   reloj que decide cuál se ve. Inicio mide 127,4 (antes 125,8, +1,6): el
//   store lleva sus acciones (ponerla detrás de la última, empujar a las de
//   después sin pasar del audio o del video), los textos con que empieza
//   cada tipo y los tiempos (toastTiming, toastSequence). El dibujo no entra
//   en el inicio: va en archivos aparte (toastFrames, toastLayout), porque
//   un archivo que importa el store entra entero en el chunk del inicio.
//   No hay imports nuevos.
// - 128 / 269 / Video 139 / Stickers 121: el panel de la notificación. El
//   editor mide 268,0 (antes 262,0, +6,0): sus seis secciones (las
//   notificaciones en el tiempo, el tipo, los textos, la posición, los
//   colores y el tiempo), el botón ▶ y «Editar» de su barra, y el
//   interruptor de Radix (Switch, que la app no usaba). Inicio mide 127,6
//   (antes 127,4): saber si cabe otra, para «Añadir notificación».
// - 128 / 270 / Video 139 / Stickers 121: las correcciones del panel de la
//   notificación. El editor mide 269,1 (antes 268,0, +1,1): los 4 tonos de
//   cada tipo, el tipo «Ninguno», el color de fondo, el interruptor común
//   (SwitchRow), los dos sliders del tiempo en sus componentes y las tres
//   pestañas (Mensaje, Tiempo y Estilo), con cinco iconos de lucide más.
//   No hay imports nuevos.
// - 129 / 270 / Video 139 / Stickers 121: el sticker de clima en el
//   documento. Inicio mide 128,0 (antes 127,8, +0,2): el tipo del clima y
//   sus acciones en el store (ponerlo, abrir y cerrar su panel), que el
//   chunk del inicio lleva enteros. Sus valores de partida van en un archivo
//   aparte (weatherDefaults), sin la conversión de la temperatura.
// - 129 / 276 / Video 139 / Stickers 121: el clima en el lienzo. Editor mide
//   275,8 (antes 269,6, +6,2): el shader de las 8 escenas (unos 4,3 kB,
//   con sus comentarios, como los demás shaders), su pintor WebGL, el
//   dibujo en 2D con el diseño sencillo y sus iconos, y el nodo del lienzo.
//   No hay imports nuevos. El panel (paso siguiente) sumará algo más.
// - 129 / 278 / Video 139 / Stickers 121: el panel del clima. Editor mide
//   277,9 (antes 275,8, +2,1): el panel con la vista previa, la
//   temperatura con «±», la unidad, el movimiento y la rejilla de los 8
//   diseños (sus cards se pintan al abrirlo, sin imágenes aparte). No hay
//   imports nuevos.
// - 129 / 279 / Video 139 / Stickers 121: la temperatura del clima se oculta
//   si no tiene sentido con el diseño. Editor mide 278,2 (antes 277,9,
//   +0,3): esta regla y su nota en el panel, y las dos correcciones del
//   campo de antes (no dejar escribir de más y el campo vacío). No hay
//   imports nuevos.
// - 129 / 287 / Video 139 / Stickers 121: la hora y la fecha en el lienzo.
//   Editor mide 286,4 (antes 278,3, +8,1): los 16 dibujos en 2D (8 de hora
//   y 8 de fecha, con sus medidas y colores), el texto y el movimiento, los
//   dígitos de siete segmentos, la tinta del sello y el nodo del lienzo.
//   Inicio mide 128,2 (antes 128,0): los dos tipos y sus acciones en el
//   store. No hay imports nuevos. Los paneles (paso siguiente) sumarán algo.
// - 129 / 290 / Video 139 / Stickers 121: los paneles «Hora» y «Fecha».
//   Editor mide 289,6 (antes 286,4, +3,2): un panel para los dos, con la
//   vista previa, la hora a mano (12 h y 24 h, «Ahora»), la fecha con
//   «Hoy», el formato, el movimiento, los colores y las rejillas de los 16
//   diseños; poner un sticker nuevo y cambiarlo sin mover su centro. La
//   colocación junto al panel pasa del clima a placeBesidePanel, que la
//   comparten. Inicio mide 128,3 (antes 128,2): solo cambia la tabla de los
//   trozos del editor, sin código nuevo. No hay imports nuevos.
// - 129 / 291 / Video 139 / Stickers 121: la novedad del nombre nuevo
//   (Lienzi). Editor mide 290,1 (antes 289,98; pasa justo de 290): solo el
//   texto de la novedad en la lista. No hay imports nuevos.
// - 129 / 293 / Video 139 / Stickers 121: el dibujo se guarda solo (el editor
//   mide 292,1; Inicio no cambia). Suman 2,1 kB: convertir el documento en
//   registros, escribirlos (con idb-keyval, 0,3 kB) y decidir cuándo.
// - 130 / 296 / Video 139 / Stickers 121: «Seguir editando» después de
//   recargar. Inicio mide 129,4 (antes 128,3, +1,1): saber si hay un dibujo
//   guardado y pedir el resto; parte del aumento es que React va ahora en su
//   propio archivo, que comprime peor. Editor mide 295,1 (antes 292,1, +3,0):
//   buscar el dibujo, volver a armarlo y borrar los olvidados, en un trozo
//   aparte (`savedDrawings`) que se descarga con el inicio ya pintado.
// - 131 / 298 / Video 139 / Stickers 121: la miniatura de «Seguir editando»
//   y guardar los videos. Inicio mide 130,0 (antes 129,4, +0,6): el botón con
//   la miniatura, el diálogo y otro archivo común que el empaquetador separa.
//   Editor mide 296,3 (antes 295,0, +1,3): dibujar la miniatura, mirar si el
//   video cabe y guardar en qué momento está. No hay imports nuevos.
// - 131 / 300 / Video 139 / Stickers 121: las correcciones del editor. Editor
//   mide 298,1 (antes 296,3, +1,8): la copia ya pintada de «Sello», tocar un
//   sticker para cambiar su diseño, las pestañas pegadas de «Notificación» y
//   cambiar de panel al elegir otro sticker. No hay imports nuevos.
// - 131 / 302 / Video 139 / Stickers 121: más correcciones del editor. Editor
//   mide 300,2 (antes 298,1, +2,1): la fila de fuentes, los emojis de un texto
//   con degradado en Safari y el nombre de la fuente en dos líneas. Tampoco
//   hay imports nuevos.
// - 131 / 305 / Video 139 / Stickers 121: «¿Qué puedo insertar?» en un
//   acordeón. Editor mide 303,6 (antes 301,3, +2,3): el `Accordion` de Radix,
//   que la app no usaba, y los textos de cada elemento.
// - 131 / 308 / Video 139 / Stickers 121: el menú «Insertar» en una rejilla
//   de stickers con dos diseños. Editor mide 306,9 (antes 304,7, +2,2): las
//   tablas de cada diseño (colores, sitio y nombre de sus 19 imágenes, que
//   van aparte), sus componentes y el `Panel` en el centro. No hay imports
//   nuevos.
// - 131 / 310 / Video 139 / Stickers 121: el diseño «Recortes» del menú
//   «Insertar». Editor mide 308,0 (antes 306,9, +1,1): su tabla (colores,
//   sitio y nombre de sus 13 imágenes) y el borde rasgado de los papeles.
// - 131 / 321 / Video 139 / Stickers 121: los marcos de foto en el lienzo.
//   Editor mide 319,0 (antes 308,4, +10,6). Los 12 pintores son 10,2; el
//   resto, el recorte de la foto y sus fuentes. Cargarlos bajo demanda no
//   ayuda: el lienzo, la exportación y un dibujo guardado los esperarían.
// - 131 / 326 / Video 139 / Stickers 121: poner los marcos y su panel. Editor
//   mide 324,0 (antes 319,0, +5,0): la opción del menú con sus imágenes (1,7)
//   y el panel, con la copia pequeña para mover la foto (3,3). No hay
//   bibliotecas nuevas.
// - 131 / 328 / Video 139 / Stickers 121: «Fondo desenfocado» en la caja de
//   los textos. Editor mide 326,7 (antes 324,2, +2,5): el desenfoque, lo que
//   pinta en el lienzo y al exportar, su botón y su sección. No hay
//   bibliotecas nuevas.
// - 131 / 337 / Video 139 / Stickers 121: los filtros de texto. Editor mide
//   336,0 (antes 327,1, +8,9): los shaders de los 12 filtros y su pintor. No
//   hay bibliotecas nuevas. Cargarlos bajo demanda no ayuda: el lienzo, la
//   exportación y un dibujo guardado los esperarían.
// - 131 / 339 / Video 139 / Stickers 121: el botón «Filtros» y su fila. Editor
//   mide 337,6 (antes 336,0, +1,6): la fila, que comparte la rueda con la de
//   fuentes, los iconos y el dibujo del filtro en el editor de texto.
// - 131 / 341 / Video 139 / Stickers 121: «Color principal» de los textos.
//   Editor mide 339,3 (antes 337,8, +1,5): el cálculo del color que lo
//   acompaña (OKLCH, sin biblioteca) y las reglas de los tres diseños. En el
//   inicio no entra nada: el store ya no calcula el color de las letras.
// - 131 / 346 / Video 139 / Stickers 121: el motor de las animaciones de
//   entrada de los textos. Editor mide 345,4 (antes 340,7, +4,7): los tiempos,
//   el reparto en letras o palabras y su pintor, con tres animaciones. No hay
//   bibliotecas nuevas.
// - 131 / 349 / Video 139 / Stickers 121: el botón «Animación», su fila y otras
//   nueve animaciones. Editor mide 348,2 (antes 345,4, +2,8): sus curvas, lo
//   que añaden al pintor (desenfocar, recortar, temblar, los signos al azar) y
//   los iconos.
// - 131 / 351 / Video 139 / Stickers 121: los textos también entran con el
//   audio, el video y el ▶ de la barra. Editor mide 350,1 (antes 348,7, +1,4):
//   el reloj de lo que se reproduce, que comparten con las notificaciones, y
//   medir cuándo termina de entrar cada texto.
// - 131 / 353 / Video 139 / Stickers 121: la sección «Animación» de «Fuente y
//   estilo». Editor mide 352,0 (antes 350,4, +1,6): sus ajustes, la caja que
//   crece con el texto y la vista previa, que ahora también entra.
// - 131 / 354 / Video 139 / Stickers 121: los iconos de los controles en los
//   textos de las novedades. Editor mide 353,2 (antes 352,4, +0,8): los textos
//   van en trozos, y los iconos que comparten con el editor, en un archivo
//   aparte de 6,6 kB, para no descargarlo entero al abrirlas desde el inicio.
// - 131 / 355 / Video 139 / Stickers 121: la cuadrícula de la vista. Editor
//   mide 354,2 (antes 353,2, +1,0): sus líneas, elegir si va en blanco o en
//   negro y los segmentos del menú. No hay bibliotecas nuevas. Inicio mide
//   131,0: su tecla y su estado.
// - 132 / 355 / Video 139 / Stickers 121: la sección «Reproductor» (miden 131,1
//   y 354,0). En Inicio crecen el store y los atajos, que comparte con el
//   editor: en qué sección se abre un documento, pausar el video al salir de
//   ella y la tecla K. El ▶ del lienzo va en el editor.
// - 132 / 358 / Video 139 / Stickers 121: la tira del video (el editor mide
//   355,6, +1,6; Video, 135,6, +1,7). En el editor, la tira con sus asas, que
//   sustituye a la barra de reproducción, y las cuentas del trozo. En Video,
//   leer miniaturas con mediabunny, que ahora se descarga al abrir un video.
// - 133 / 358 / Video 139 / Stickers 121: el volumen del video y su historial
//   aparte (el inicio mide 132,0, +0,3; el editor, 356,6). Está en el store y
//   en los atajos Ctrl + Z y K, que el inicio comparte con el editor.
// - 133 / 360 / Video 139 / Stickers 121: el audio de un video suena con él.
//   Editor mide 358,4 (antes 356,9, +1,5): colocarlo según el reloj del video,
//   qué parte se oye con su trozo y el guardado automático. Video mide 136,7
//   (antes 135,6): mezclar los dos sonidos al exportar. En Inicio solo entra
//   pedir permiso para sonar (`videoAudioContext`), por la tecla K.
// - 133 / 362 / Video 139 / Stickers 121: la barra del audio en Reproductor.
//   Editor mide 360,1 (antes 358,4, +1,7): su onda a la escala del video, sus
//   asas, las cuentas del trozo y cuál de las dos barras está activa.
// - 133 / 365 / Video 139 / Stickers 121: la línea de Reproductor, fija en el
//   centro. Editor mide 363,0 (antes 361,4, +1,6): los gestos para deslizar las
//   barras (el impulso, la rueda, empujar en los lados), la vista que las mueve
//   fuera de React y los segundos de encima.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const BUILD_DIR = "build";
const BUDGETS_KB = { Inicio: 133, Editor: 365, Video: 139, Stickers: 121 };
/** Los trozos que solo se descargan al abrir o exportar un video o usar audio. */
const VIDEO_CHUNK =
  /^assets\/(mediabunny|encodeVideo|VideoExportDialog|audioFile|readThumbnails|videoFormats)-/;
/** Los trozos que solo se descargan con el primer sticker. */
const STICKER_CHUNK =
  /^assets\/(lottieSticker|lottieFile|mainThreadSticker|stickerWorker)-/;

const gzipKb = (file) =>
  gzipSync(readFileSync(join(BUILD_DIR, file)), { level: 9 }).length / 1000;

// Los scripts de index.html: <script src> y <link rel="modulepreload">.
const html = readFileSync(join(BUILD_DIR, "index.html"), "utf8");
const homeFiles = [
  ...html.matchAll(/<script[^>]*\ssrc="\/([^"]+\.js)"/g),
  ...html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="\/([^"]+\.js)"/g),
].map((match) => match[1]);
if (homeFiles.length === 0) {
  console.error("No se encontró ningún script en build/index.html.");
  process.exit(1);
}

const allAssets = readdirSync(join(BUILD_DIR, "assets"))
  .filter((name) => name.endsWith(".js"))
  .map((name) => `assets/${name}`);
const lazyFiles = allAssets.filter((file) => !homeFiles.includes(file));
const videoFiles = lazyFiles.filter((file) => VIDEO_CHUNK.test(file));
const stickerFiles = lazyFiles.filter((file) => STICKER_CHUNK.test(file));
// Todo lo demás cuenta como Editor: si el codificador o lottie-web cambiaran
// de nombre, engordaría esta línea y el presupuesto fallaría, en vez de no
// medirse.
const editorFiles = lazyFiles.filter(
  (file) => !VIDEO_CHUNK.test(file) && !STICKER_CHUNK.test(file)
);

const sum = (files) => files.reduce((total, file) => total + gzipKb(file), 0);
const sizes = {
  Inicio: sum(homeFiles),
  Editor: sum(editorFiles),
  Video: sum(videoFiles),
  Stickers: sum(stickerFiles),
};

console.log("Presupuesto de tamaño (JS con gzip):");
let failed = false;
for (const [name, limit] of Object.entries(BUDGETS_KB)) {
  const size = sizes[name];
  const ok = size <= limit;
  failed ||= !ok;
  console.log(
    `  ${ok ? "✓" : "✗"} ${name.padEnd(8)} ${size.toFixed(1).padStart(6)} kB de ${limit} kB`
  );
}

if (failed) {
  console.error(
    "\nEl JavaScript supera el presupuesto. Revisa qué ha crecido (p. ej. un import nuevo) o, si es necesario, sube el límite en scripts/check-bundle-size.js."
  );
  process.exit(1);
}
