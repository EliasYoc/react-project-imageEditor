# Pendientes

Mejoras opcionales e ideas guardadas al terminar el plan de 8 fases (15/11/2026). **Ninguna se empieza sin la autorización del dueño del proyecto.** Al hacer un punto, se quita de esta lista.

## Importante

1. **El editor se recarga al salir de la app y volver, y se pierde lo que había** (lo vio el dueño el 24/12/2026, mientras hacía la imagen de la vista previa en Lienzi).
   - **Causa probable, sin comprobar:** al salir, el móvil cierra la pestaña en segundo plano para ahorrar memoria, y al volver el navegador la carga de nuevo. El dibujo solo vive en la memoria, así que se pierde.
   - **Lo primero:** saber en qué móvil y navegador pasa, si es con la app instalada o en la web, y cuánto rato pasa fuera. Descartar también que sea la actualización automática: solo debería aplicarse en el inicio y sin documento (`src/features/update`).
   - **La solución de fondo:** «Guardar el documento en el navegador (IndexedDB)», en «Ideas de funciones nuevas». Es una tarea grande, con su plan y su rama.

## Mejoras opcionales

1. **Exigir los checks de CI en `dev` y `main`.** Se hace en GitHub: _Settings → Branches_, _Require status checks to pass_.
2. **Dependabot también para los paquetes de npm.** Una vez al mes, agrupado, solo versiones de más de 14 días (`cooldown`) y con PRs a `dev`. Hoy solo actualiza las acciones del workflow.
3. **Actualizaciones de npm disponibles** (las fechas de las 2 semanas ya pasaron, revisado el 13/12/2026; antes de instalar, preguntar):
   - lucide-react 1.66.0 → 1.73.0, a partir del 28/11;
   - eslint-plugin-react-refresh 0.5.7 → 0.5.8, a partir del 29/11;
   - @playwright/test 1.64.1 → 1.65.0 a partir del 19/11, o 1.65.1 a partir del 27/11;
   - mediabunny 1.65.0 → 1.66.0, a partir del 27/11;
   - **TypeScript 6 → 7**: una versión mayor, que necesita su propio plan.
4. **Avisos de `npm audit`.** Hay 12, todos de herramientas de desarrollo:
   - minimatch, que viene de typescript-eslint;
   - deepmerge, glob y @rollup/plugin-node-resolve, que vienen de workbox-build.

   Se revisan cuando salgan versiones corregidas. En lo que llega al navegador hay 0.

5. **El menú de la vista no se renderiza con cada paso del zoom.** `ViewMenu` lee el zoom para el texto «Zoom: N %» y para desactivar «Acercar» y «Alejar», que solo se ven con el menú abierto. Aun así se vuelve a renderizar en cada paso del zoom con el menú cerrado: unos 54 componentes por paso (sus dos botones, los tooltips y el menú de Radix), medido el 24/11/2026. No cambia nada en la pantalla.
   - **Arreglo:** que `Menu` (`components/ui`) avise de cuándo se abre y se cierra (una prop opcional), y que `ViewMenu` lea el zoom solo con el menú abierto.
   - **Ganancia pequeña:** son componentes HTML sencillos; no se ha medido el tiempo.

6. **Que un sticker lento se pinte menos veces, en la página.** Desde el 14/12/2026 los stickers se pintan en workers, y uno pesado ya no frena la página. Este punto queda para los que se siguen pintando en la página (`mainThreadSticker.ts`): sin workers (Safari antes de la 16.4) o con imágenes, textos o máscaras de luminancia. Allí, el pintado por turnos da 8 ms por frame a los stickers, pero siempre pinta al menos uno, aunque tarde mucho más. Un sticker que tarda 50 ms en pintarse se pinta igual en cada frame, y la página no atiende el trazo, el arrastre ni los paneles. Pasó con un sticker con máscaras de capa (arreglado aparte el 03/12/2026: su canvas va en la CPU), pero puede pasar con otros pesados, p. ej. con muchísimas formas.
   - **Arreglo:** que el tiempo de más quede como deuda. Si pintar un sticker tardó 40 ms, los siguientes frames no pintan stickers hasta pagarla (8 ms por frame), así la app siempre tiene tiempo.
   - **Se ve:** los stickers normales no cambian. Los muy pesados, en un móvil lento, se ven a menos fotogramas por segundo, pero todo lo demás va fluido.
   - **Ya hecho aparte** (03/12/2026): mientras se aprieta el lienzo (dibujar, arrastrar, pellizcar), los GIFs y los stickers se quedan quietos (`holdAnimations`), y con un panel abierto se pausan. Este punto sigue haciendo falta para el resto del tiempo: un sticker pesado que se reproduce mientras se usan los botones o la barra de herramientas.
   - **Hecho** (14/12/2026): pintarlos en workers, con la versión sin `eval` de lottie-web y un `document` mínimo (ver `docs/gifs-y-stickers.md`). La versión para workers de lottie-web no se usa: lleva `eval`.

7. **Memoria y repintado de los lienzos: para investigar** (12/12/2026). Medido con el volcado de memoria de Chrome (_memory-infra_; ventana de 1536 × 770, densidad 1,25, lienzo en blanco «Pantalla»): cada capa de Konva ocupa 7 MB. Un lienzo solo reserva memoria cuando se pinta o se limpia por primera vez, así que los rasters de pintura y resaltador y el del trazo en curso no ocupan nada hasta el primer trazo. Desde el 12/12/2026 la capa del resaltador se monta al elegirlo (`HighlightLayer.tsx`) y el relleno de Fondo no se limpia si nunca se pintó: el lienzo en blanco pasó de 42,3 a 28,2 MB. Hoy no hay ningún problema medido; si un móvil se queda sin memoria (Safari tiene un tope para el total de los lienzos), se mide allí primero. De menos a más trabajo:
   1. **Rasters por rectángulos sucios o por teselas** (como Krita o Photoshop): una capa vacía no ocupa nada y un trazo solo repinta lo que toca. Refactor grande del motor de pinceles.
   2. **Un solo lienzo WebGL en lugar de Konva** (como Figma o Photoshop web): cada capa como una textura y los modos de fusión en un shader. Supone reescribir el núcleo; Konva fue una decisión del plan aprobado.

8. **Medir las visitas** (24/12/2026). El dueño lo dejó para más adelante por dudas sobre dónde quedan los datos de las visitas.
   - **Qué se mediría:** las visitas y cuántas personas exportan algo (un evento propio, «exportó», con imagen o video). Lo segundo dice si la app sirve.
   - **Opciones vistas** (precios de diciembre de 2026, sacados en parte de sitios que comparan precios; confirmarlos antes de elegir). Las tres funcionan sin cookies ni datos personales:
     - **Umami Cloud** (la recomendada): gratis hasta 100.000 eventos al mes (1 web, datos de 6 meses); el plan Pro cuesta 20 USD al mes por 1 millón. Una etiqueta `<script>`, sin npm. Código MIT.
     - **Vercel Web Analytics:** gratis hasta 50.000 eventos al mes; al pasarse, deja de medir hasta 7 días. Solo funciona en Vercel.
     - **Plausible:** de pago, desde 9 USD al mes por 10.000 visitas.
   - **Si los datos tienen que quedar en manos del dueño:** Umami alojado por él. El programa es gratis, pero necesita un servidor y una base de datos.
   - **Sin confirmar:** si los planes gratis de Umami y de Vercel admiten eventos propios, y si Vercel se puede usar sin su paquete de npm (`@vercel/analytics`, MIT).
   - **Cómo se haría:** el script solo mide en el dominio de producción (`SITE_URL` en `src/lib/site.ts`), no en local, en los e2e ni en las versiones de prueba de Vercel.

## Ideas de funciones nuevas

Cada una necesita un plan propio, aprobado antes de empezar:

- capas. Cada capa del usuario no debería ser una `Layer` de Konva (cada una es otro lienzo a pantalla completa): grupos dentro de las capas actuales, o rasters por teselas (ver «Memoria y repintado de los lienzos» en las mejoras opcionales).
- **Guardar el documento en el navegador (IndexedDB)** (idea del 08/12/2026): que recargar, cerrar la pestaña o salir no pierda el dibujo, también en el móvil. Se descartó a cambio un aviso al recargar (`beforeunload`): el navegador solo muestra su propio diálogo, no se puede personalizar y en el móvil casi no sale.
  - **Qué se guarda:** el log (trazos como puntos y pincel, textos y elementos), el fondo, el tamaño del lienzo y los archivos (foto, imágenes, GIFs y stickers) como Blobs. Sin el historial de deshacer.
  - **Cuándo:** un momento después de cada cambio (p. ej. 1 s sin tocar nada) y al salir de la pestaña.
  - **Al volver:** en el inicio, una opción «Seguir con el dibujo anterior» con miniatura, en vez de restaurar solo. Es un cambio visible: antes, boceto para el dueño.
  - **A decidir:** el video (puede pesar cientos de MB: guardarlo solo si cabe, con `navigator.storage.estimate()`, y avisar si no) y pedir `navigator.storage.persist()` (Safari borra los datos de un sitio tras 7 días sin usarlo).
  - **Biblioteca:** `idb-keyval` (~0,6 kB con gzip, Apache-2.0, estable) o la API de IndexedDB a mano (40–60 líneas, menos legibles). La recomendada es `idb-keyval`; instalarla se pregunta antes.
  - **Tamaño de la tarea:** grande (store, archivos, inicio, video): plan con Opus en un archivo y su propia rama (p. ej. `feat/autosave`).
- **Pinceles realistas: mejorar los que hay, no añadir más.** El dueño decidió (19/12/2026) no añadir más pinceles a «Realistas»: el trabajo va a mejorar los que ya están, Grafito, Acuarela, Acuarela húmeda y Mezclar con agua. No se proponen pinceles realistas nuevos.
  - **Lo que hay** (del video de referencia, Procreate «Realistic watercolour»): «Acuarela» (`feat/watercolor-brush`, 19/12/2026) es transparente, con borde oscuro, manchas claras y oscuras, fibras y granulación. Desde `feat/mejoras-watercolor-brush`, su borde ondula y su punta es una gota, que desde `feat/mejoras-watercolor-brush-2` gira poco a poco a lo largo del trazo. «Acuarela húmeda» (`feat/new-watercolor-brushes`) y «Mezclar con agua» (`feat/wet-blender`) también están.
  - **No se vuelve a proponer:** un charco al final del trazo (al soltar) se probó en la Acuarela y el dueño lo quitó.
  - **Descartados como pinceles nuevos:** otros bordes de acuarela (las motas de pigmento fuera de la mancha, «Rough Edged», y el interior lavado con una línea fina y oscura en todo el borde, «Dark Edge Wash») y los colores que se corren («Water Bleed»). Solo vuelven si sirven para mejorar uno de los que hay (por ejemplo, como un ajuste de la Acuarela), y se proponen así.
  - **Mejoras posibles**, cada una con permiso del dueño:
    - **Una hoja de papel como fondo** (una opción nueva en Fondo): el papel se ve también donde no hay pintura. Cambio visible: antes, boceto para el dueño.
    - **Que la punta siga la inclinación del Apple Pencil** («Shape» de Procreate; la gota y el giro graduado ya están en Acuarela), sobre todo en Grafito (sombrear con el lateral de la mina), y como pieza de ella, que la punta se aplaste (también con la presión, si algún pincel lo necesita). Para ajustarla hace falta un iPad con Apple Pencil o una tableta con un lápiz que dé la inclinación.
    - **Origen de forma y origen de grano, como el Brush Studio de Procreate** (idea del dueño, 19/12/2026), en los cuatro pinceles realistas. Solo estas funciones:
      - **Cada pincel trae una imagen de punta de serie** («origen de forma», Shape source), en vez de la punta que dibuja el código. El borde del trazo y los toques salen de ella, y se ven más naturales.
      - **El grano también es una imagen** («origen de grano», Grain source). Grafito y las acuarelas ya la tienen: los papeles de `grainPapers.ts`, fijos al lienzo como el modo «texturizado» de Procreate. Mezclar con agua no tiene grano; si lleva uno, se decide con una hoja de comparación.
      - **El usuario puede cambiar las dos** por una imagen suya.
      - **«Restablecer»** vuelve a las imágenes de serie si no le gusta el cambio.
      - **Lo que hay que resolver:**
        - **Las imágenes de serie.** Las de Procreate no se pueden copiar (licencia propia). Tienen que ser CC0 (avisadas en `licencias.txt`, como los papeles) o hechas para la app, por ejemplo fotos o escaneos de manchas y trazos reales; el dueño puede aportar algunas.
        - **El borde oscuro de las acuarelas.** Usa lo lejos que está cada píxel del borde de la forma (el canal G de `createGrainTip`); con una imagen hay que calcularlo al cargarla. También `tipSizeScale` (lo que mide de media el contorno).
        - **La resolución.** Con pinceles grandes y al exportar al doble, una imagen pequeña sale borrosa: quizá de 256 o 512 px. Mientras se descarga la de serie, se pinta con la punta de ahora.
        - **Cambia el aspecto de pinceles ya aprobados:** hojas de comparación y prueba en el iPhone, pincel a pincel.
        - **Lo que ya está pintado no cambia.** Al cambiar la imagen, los trazos anteriores conservan la suya al deshacer, rehacer y exportar: la imagen va con el trazo, como la figura del pincel Formas.
        - **Las imágenes del usuario:** dónde se eligen (en la biblioteca de pinceles; es un cambio visible, con boceto antes), comprobarlas al entrar (formato y tamaño, pasadas a escala de grises) y si se guardan para la próxima vez (hoy la app no guarda nada en el navegador; ver «Guardar el documento en el navegador»).
      - **Tamaño de la tarea:** grande y delicado (el motor de pinceles en WebGL, una pantalla nueva y las imágenes del usuario). Plan con Opus en un archivo y su propia rama.
    - **Retoques de «Acuarela»**, si al probarla hacen falta: que el trazo empiece más claro y suave (como en la imagen de referencia del dueño) y vetas de pincel seco cuando va rápido o le queda poca agua.
    - **Rendimiento de «Mezclar con agua»** (`smudge.ts`, medido el 19/12/2026 en Edge, con una capa de 1080 × 1920, el pincel a 60 px y un trazo de 1000 px). En el iPhone va bien.
      - **Al arrastrar va fluido:** 0,2 ms por cada 5 puntos (1,6 ms con la CPU 4 veces más lenta).
      - **Repintar el trazo entero** (al soltar y al deshacer) tarda unos 42 ms, y 80 ms con la CPU lenta. El objetivo del plan era menos de 30 ms; el Desenfoque tarda 35. Un pincel pequeño pone más sellos y tarda más: a 15 px, 200 ms con la CPU lenta.
      - **Deshacer** vuelve a la última copia guardada (cada 20 trazos) y repinta desde ahí: tras muchos trazos del mezclador, puede tardar medio segundo o más en un móvil lento (calculado con el tiempo de cada trazo, sin medirlo).
      - **Si en un móvil lento se notan pausas**, una de estas opciones:
        1. **Guardar las copias según lo que tarda pintar** (`PaintRaster`), no solo cada 20 trazos: deshacer vuelve a ser rápido. Pequeño, con la misma memoria.
        2. **Al soltar, quedarse con lo pintado en vivo** en vez de repintarlo: quita la pausa al soltar. Mediano y delicado: deshacer y rehacer tienen que dar lo mismo.
        3. **El mezclador en WebGL**, como el Grafito: todo mucho más rápido (sin medir). Grande, con su plan.
      - **Descartado:** difuminar cada 2 sellos. Cuesta un 30 % menos, pero deja un escalón leve al principio de cada rastro.
  - **Tamaño de la tarea:** mediano o grande y delicado (motor de pinceles en WebGL): Opus, con un plan en un archivo si es grande.

### Ideas para el video

Recomendadas al hacer la primera versión (abrir, reproducir y exportar, 17/11/2026), de menos a más trabajo:

1. **Guardar el fotograma actual como imagen.** Casi gratis: la exportación de imagen ya sabe componer un fotograma.
2. **Exportar sin sonido.** Una opción en el diálogo de exportar.
3. **Arrastrar o pegar un video en el inicio**, como una foto. Pequeño, pero cambia el texto del aviso al arrastrar.
4. **Elegir la resolución y la calidad** al exportar. Pequeño; el 4K necesita además trabajo de memoria.
5. **Recortar el inicio y el fin** (lo más útil de todo). Medio: mediabunny lo trae, pero empezar más tarde obliga a volver a codificar el sonido, y algunos navegadores (Firefox, Linux) no tienen codificador AAC.
6. **Girar o recortar el encuadre.** Medio: cambia el tamaño del documento.
7. **Filtros de color sobre el video.** De medio a grande: un filtro por fotograma. Los filtros de foto (`editor/engine/filters/`, WebGL) ya existen; faltaría pasarles cada fotograma del video.
8. **Textos y dibujos con tiempo** (p. ej. un texto del segundo 3 al 8). Grande: cada elemento necesita su intervalo y hace falta una línea de tiempo.

### Ideas para el audio

Fuera de la primera versión (un audio en la foto y el lienzo, 22/12/2026; ver [docs/audio.md](docs/audio.md)):

- **Varios audios en el modo video**, mezclados con el sonido del video. Era el siguiente paso previsto: el panel y el motor de escucha ya existen; faltan la mezcla (un `OfflineAudioContext` con varias fuentes) y elegir dónde empieza cada audio en el video.
- **Arrastrar o pegar un audio en el editor**, como las imágenes.
- **Igualar el volumen** de canciones muy bajas o muy altas (normalizar con la energía que ya se mide para la onda).

### Ideas para las notificaciones

Fuera de la primera versión (22/12/2026; ver [docs/notificaciones.md](docs/notificaciones.md)):

- **Un botón de acción** en la notificación («Deshacer», «Ver»), como en los avisos de Sileo. Quedó fuera porque en el video exportado no se puede tocar: solo sería un dibujo. Si se hace, es un campo más (`ToastConfig`) y un trozo más en `paintToast`.

### Ideas para explicar (13/12/2026)

Recomendadas por Claude al preguntarle qué funciones faltan. El dueño pidió apuntarlas para que se las explique con calma, con ejemplos o un boceto, **antes de decidir** si alguna se hace. Ninguna necesita instalar nada salvo donde se dice. Por lo que se vio en el README y el código, el editor aún no tiene ninguna; si alguna ya existe, se quita.

#### Lo que tienen casi todos los editores y aquí falta

1. **Recortar, girar y enderezar la foto**: proporciones fijas (libre, 1:1, 4:5, 9:16, 16:9), girar 90°, voltear y una rueda para enderezar unos grados. Mediano: cambia el tamaño del documento. Con `konva`.
2. **Ajustes básicos de la foto**: brillo, contraste, saturación, temperatura, exposición, sombras y luces, nitidez y viñeta. Un uniform más por ajuste en el programa WebGL de los filtros (`editor/engine/filters/`); podría ir en el panel Fondo, como los filtros.
3. **Filtros de color clásicos** (como los de Instagram): B/N, cálido, frío, sepia, «película», con su intensidad. Los filtros actuales son efectos (Lluvia, Nubes…). Pequeño una vez hechos los ajustes.
4. **Cuentagotas en el selector de color**: tomar un color de la foto leyendo un píxel del lienzo. `react-colorful` no lo trae, y la API `EyeDropper` del navegador solo existe en Chrome y Edge de escritorio.
5. **Formas y flechas editables**: rectángulo, círculo, línea y flecha como elementos que se mueven y cambian de color (para anotar capturas). El pincel «Formas» estampa figuras en el trazo, que no es lo mismo. Con `konva`.
6. **Emojis como stickers**: un selector de emojis que los inserta como elementos, con las fuentes del sistema. Se podrían enlazar también los emojis animados de Google (Noto), que ya se pueden insertar como Lottie.
7. **Pixelar o difuminar para tapar datos** (caras, matrículas, un DNI): un modo «mosaico» o un rectángulo de pixelado que se mueve. Pequeño; reutiliza lo que hace el pincel Desenfoque.
8. **Plantillas de tamaño para el lienzo en blanco**: historia (1080 × 1920), publicación (1080 × 1080), portada, A4… Pequeño.
9. **Copiar el estilo de un texto y pegarlo en otro**, y **guías de alineación** que atraen el elemento al centro del lienzo al moverlo (como en Instagram). Konva ayuda con las dos.
10. **Collage**: abrir varias fotos en una cuadrícula de 2, 3 o 4 huecos. Grande; mejor después de las capas.
11. **Quitar el fondo de una foto** (recortar la persona). **Necesita instalar** un modelo de IA para el navegador (`@imgly/background-removal`, con licencia AGPL, o un modelo ONNX con `onnxruntime-web`); el modelo pesa decenas de MB y se descargaría solo al usarlo. Antes, comparar tamaño, mantenimiento y licencia.
12. **Abrir fotos HEIC del iPhone en Chrome o Windows** (Safari ya las abre). **Necesita instalar** `heic2any` o `libheif-js` (~1 MB, cargado bajo demanda).

Orden recomendado entonces: el guardado en el navegador (en las ideas de arriba), recortar y girar, ajustes y filtros de color, cuentagotas, y formas y flechas. Del video, subir de prioridad «Recortar el inicio y el fin» y «Guardar el fotograma actual como imagen».

#### Ideas que no tiene ninguna app

Funciones que otras apps no hacen, muchas veces por negocio (quieren el proyecto en su nube, guardar cuesta dinero o pocos usuarios las usarían). Siguen la línea de los stickers Lottie, el fondo líquido y las Manchas.

1. **El PNG también es el proyecto**: al exportar, el documento editable (trazos, textos, stickers y ajustes) va dentro del PNG, en un bloque de metadatos `iTXt`. Abierto otra vez en el editor, todo vuelve editable; para otras apps es un PNG normal. Unas 30 líneas (escribir un bloque PNG con su CRC). A decidir: si las fotos insertadas van dentro, porque engordan el archivo.
2. **Filtros pintados con el dedo**: el filtro sale solo donde se pinta una máscara (la Lluvia en el cielo, el Mojado en el agua). Los pinceles de sellos ya existen; la máscara sería una textura más en el programa de los filtros.
3. **Cinemagraph desde un video**: se pinta una zona y solo esa se mueve (el agua, el pelo); el resto queda en un fotograma quieto, y se exporta en bucle. Usa la misma máscara que la idea 2 y la exportación de mediabunny.
4. **Crear stickers de Telegram**: exportar trazos y textos como `.tgs` (el Lottie comprimido de Telegram), con una animación de «se dibuja solo». Los contornos de perfect-freehand ya son polígonos (las _shapes_ de Lottie), y el «se dibuja» se hace recortando el trazo. Límites de Telegram: 512 px, 3 s y 64 kB, así que habría que simplificar los puntos. Variante: stickers de video de Telegram (WebM con transparencia); sin comprobar si WebCodecs codifica VP9 con transparencia en todos los navegadores.
5. **Pincel de tinta líquida**: los trazos se funden entre sí como gotas de mercurio, el fondo líquido de los textos pero al dibujar. Reutiliza la unión suave (_smooth-union_) del efecto gooey.
6. **Stickers con física**: al inclinar el móvil (`DeviceOrientation`), los stickers, las burbujas o los emojis caen, rebotan y se amontonan; se exporta como video. Para cajas que caen bastan unas 100 líneas; para choques realistas haría falta una biblioteca, que se preguntaría antes.
7. **Filtros que siguen la música del video**: las Luces difusas laten con el ritmo, la Lluvia arrecia en el estribillo, las Burbujas suben con los graves. Se leen los graves y los agudos del sonido con Web Audio y se pasan como un uniform más.
8. **Texto que sigue el trazo del dedo**: se dibuja una curva cualquiera y el texto va encima. Canva tiene texto en arco, no sobre un trazo libre. Konva trae `TextPath`.
9. **Texto con la foto dentro**: las letras son una ventana a la foto; alrededor, las Manchas o un color. Pocas líneas con el modo de composición de Konva.
10. **Simetría y caleidoscopio al dibujar**: cada trazo se repite en espejo en 2, 4 u 8 ejes. Con el registro de trazos, solo hay que duplicar los puntos.
11. **Historial que se arrastra**: un deslizador para ir por el deshacer y ver el dibujo en cualquier momento, y exportar el _timelapse_ de cómo se hizo como video (los trazos ya guardan sus puntos y su semilla).
12. **Contraste automático según la foto**: elegir el texto blanco o negro mirando los píxeles de la foto que quedan debajo, como ya se hace con la caja de fondo (`editor/elements/boxTextColor.ts`).
13. **Paleta de colores de la foto**: cinco colores sacados de la foto, listos en el selector para el texto, el pincel y las Manchas.

Top 3 recomendado: el PNG que es proyecto (1), los filtros pintados (2, cuya máscara sirve luego para el cinemagraph) y los stickers de Telegram (4).
