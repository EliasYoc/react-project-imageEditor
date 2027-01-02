# Tests pendientes

Casos que se apuntan al hacer una tarea para escribirlos cuando el dueño lo
pida (regla 4 de `CLAUDE.md`). Al escribir uno, se quita de la lista.

## Sección «Reproductor» (video)

- **e2e (móvil):** en Reproductor, dos dedos hacen zoom sin reproducir el
  video, también si empiezan encima del ▶.
- **e2e:** con las barras ocultas, tocar el lienzo reproduce y pausa, y el ▶ no
  sale.
- **unit:** «Seguir editando» y el guardado automático vuelven a la sección en la
  que se estaba.
- **unit:** con el foco en el ▶, Intro y Espacio reproducen y pausan.
- **manual (iPhone):** a 320 px de ancho (iPhone SE de 2016) caben los cuatro
  botones de la cabecera.

## El video, encima de las barras de Reproductor

- **e2e:** con zoom hecho, pasar de Reproductor a Dibujar y volver no cambia el
  zoom.
- **manual (iPhone y Android):** girar el móvil con un video abierto lo vuelve a
  ajustar, también al volver a ponerlo derecho.
- **e2e:** con las barras ocultas, el video ocupa toda la pantalla, y al
  mostrarlas vuelve a caber encima.
- **e2e (móvil):** poner una notificación desde Reproductor deja el video encima
  de la hoja de su panel y, al cerrarla, en Texto, ocupa toda la pantalla.
- **e2e:** el ▶ queda en el centro del video, también con la barra del audio.

## El historial del video

- **e2e:** desde Reproductor, cambiar el color en Fondo no cambia de sección, y
  «Deshacer» en Dibujar lo devuelve.
- **e2e:** tras recortar y deshacer, recargar y «Seguir editando» deja rehacer.
- **unit:** los botones de la cabecera no reciben el foco en Reproductor.

## El audio de un video

- **unit:** añadir un audio con un video abre Reproductor, sin el panel, y con la
  onda leída empieza por su parte más fuerte.
- **e2e:** recargar y «Seguir editando» conserva el audio, que suena al
  reproducir.
- **e2e:** con el video al 0 %, se exporta solo el audio, y el diálogo no dice
  «sin sonido».
- **e2e:** con la barra pulsada, una nota más corta que el video cambia de
  momento.
- **e2e:** con el principio del video recortado, el MP4 empieza con la misma
  parte de la canción que antes de recortarlo.
- **unit:** una nota más corta que el video, a mitad de él, sigue en su segundo
  al recortar el principio; si ya no cabe, se adelanta.
- **unit:** mover el dedo más de 8 px antes de tiempo recorre el video, aunque
  después se quede quieto.
- **unit:** si el video estaba en marcha, al soltar la canción sigue.
- **unit:** una canción que ya suena entera no lleva aviso.
- **manual (iPhone y Android):** mantener pulsada la canción no abre el menú del
  sistema ni selecciona nada, y en Android vibra.
- **e2e:** «Seguir editando» un video con audio lo abre sin ninguna barra
  seleccionada, y sin la papelera ni el disco.
- **unit:** deshacer «añadir el audio» con la barra del video seleccionada no la
  suelta.
- **manual (iPhone):** el audio y el video suenan a la vez, también con
  auriculares Bluetooth y con el interruptor de silencio.

## El volumen del video

- **e2e:** un video exportado con el volumen al 50 % suena a la mitad.
- **e2e:** con el volumen bajado, recargar y «Seguir editando» lo conserva.
- **unit:** en iOS, soltar el video desconecta su `GainNode` y suspende el
  contexto.
- **manual (iPhone):** bajar el volumen se oye en el editor mientras se
  arrastra, también con el interruptor de silencio puesto, y sigue sonando al
  volver de otra app.
- **manual (iPhone con iOS anterior al 26):** el botón solo quita y devuelve el
  sonido.

## La línea de tiempo de Reproductor

- **e2e:** lanzar las barras las desliza y frenan solas, con el dedo y con el
  ratón; tocar ▶ mientras tanto reproduce desde donde van.
- **e2e:** en un video largo, llevar un asa al lado de la pantalla sigue
  recortando, y un asa que ya estaba ahí se lleva hacia dentro sin que las
  barras empujen.
- **e2e:** sin la barra seleccionada, lo recortado no sale en gris a los lados, y
  tocar el gris la suelta.
- **manual (iPhone y Android):** lo recortado del video se ve en gris, y no en
  negro ni a color.
- **e2e:** ensanchar la ventana con un video corto lo sigue dejando al 60 % del
  ancho, con sus miniaturas.
- **unit:** con el movimiento reducido, al soltar un asa su borde salta a la
  línea sin deslizarse.
- **unit:** `createTimelineView` pinta una vez por frame aunque cambie varias, y
  `flush`, solo si algo cambió.
- **manual (iPhone y Android):** lanzar las barras y reproducir van fluidos, con
  la imagen detrás, en un video de 10 minutos en 4K.
- **e2e:** al volver a Reproductor desde Dibujar, las miniaturas salen enteras al
  momento.
- **unit:** el asa del audio también se pega a la línea, y si la línea cae fuera
  de lo que puede recortarse, no cuenta como pegada.
- **manual (Android):** al pegarse el asa a la línea, vibra una vez.
- **unit:** con un tercer dedo, o al levantar uno y volver a ponerlo, las barras
  no dan un salto.
- **unit:** con los dos dedos casi juntos, pellizcar no da un salto.
- **e2e (móvil):** poner el segundo dedo mientras las barras se deslizan solas las
  para y las acerca.
- **e2e:** al acercar, mientras se leen las miniaturas nuevas se ven las de antes.
- **manual (iPhone y Android):** acercar del todo un video de 10 minutos va
  fluido, y los bordes de la barra seleccionada se ven bien.
- **unit:** Escape dentro de un panel o con el volumen abierto no suelta la barra
  seleccionada.
- **unit:** si el arrastre se cancela (`pointercancel`), el trozo se queda donde
  iba y no cuenta como un toque.
- **unit:** `openThumbnails` usa el fotograma clave del tramo y, sin ninguno, el
  del centro.
- **manual (iPhone):** arrastrar las asas desde los bordes no cambia de página
  (el gesto de Safari), en Safari, en Chrome y con la app instalada.
- **manual (Android):** lo mismo, con la navegación por gestos del sistema.
- **manual (iPhone y Android):** las miniaturas de un video HEVC y de uno de 10
  minutos, y el arrastre de las asas mientras se leen.

## Trozo y volumen del video (el documento)

- **unit:** «Editar la notificación» en un video recortado lo lleva a su momento
  contado desde el principio del trozo y, si quedó fuera, al final.
- **unit:** `discardNewText` no vuelve a la versión de antes si mientras se
  escribía cambió el trozo.
- **unit:** el diálogo de exportar dice «sin sonido» con el volumen a 0.
- **e2e:** un video exportado al 50 % suena la mitad, y a 0 no lleva pista de
  sonido ni avisa de haberlo perdido.
- **e2e:** en un video recortado, una notificación sale en el MP4 en el mismo
  segundo que en el lienzo.
- **manual:** exportar recortado un MOV del iPhone y un WebM.

## Radial en óvalo o círculo (panel Fondo)

- **e2e:** la imagen exportada de un radial en círculo (a la resolución de
  una foto) se ve igual que el lienzo.
- **e2e:** con el centro movido a una esquina, el círculo sigue cubriendo
  todo el documento.
- **unit:** el cónico, en un navegador sin degradado cónico, se pinta como
  radial con la forma elegida.
- **unit:** volver de Lineal a Radial conserva el círculo, y «Deshacer»
  devuelve el óvalo.

## Contorno y sombra mientras se escribe un texto

- **e2e:** un texto con contorno y sombra se ve igual en el editor y en el
  lienzo (píxeles del contorno y de la sombra junto a una letra).
- **e2e:** con degradado, el editor no pinta ni contorno ni sombra (la letra
  se sigue viendo).

## Al arrastrar Opacidad o Grano, solo se ve el slider

- **e2e:** arrastrar «Grano» (Manchas) también deja solo su slider a la vista.
- **unit:** un `Slider` sin `onDraggingChange` no lleva `data-dragging` al
  arrastrarlo (no se vuelve a pintar).
- **unit:** si el slider desaparece a medio arrastre, `isAdjusting` vuelve a
  `false` (el panel no se queda transparente).
- **e2e (móvil):** el fondo oscuro de la hoja también desaparece mientras se
  arrastra.
- **e2e:** con «reducir movimiento», el fondo oscuro de la hoja se quita sin
  fundido.

## «Óvalo | Círculo» en vertical (panel Fondo)

- **unit:** `Segmented` en vertical: las flechas arriba y abajo cambian de
  opción («Óvalo | Círculo»).

## El color de las paradas y de las manchas, en un globo (panel Fondo)

- **unit:** arrastrar una parada no abre el globo; tocarla sin moverla, sí.
- **unit:** Intro o Espacio en una parada abren su globo; en el texto (sin
  `onStopClick`), Espacio no hace nada nuevo.
- **e2e:** con el globo abierto, tocar otra parada lo lleva a esa parada.
- **e2e:** con el globo abierto, arrastrar su propia parada no lo cierra.
- **unit:** al deshacer con el globo abierto, si la parada ya no existe, el
  globo se cierra.
- **unit:** en Manchas, Escape cierra el globo y el foco vuelve a la muestra.
- **e2e (móvil):** en una pantalla de 375 px, el globo cabe entero y se
  desplaza por dentro si no cabe en alto.

## Vista previa más grande (panel Fondo)

- **e2e:** en una vista previa más grande, arrastrar el centro del radial o
  una mancha sigue dejándolos donde se suelta el dedo.
- **e2e:** en un lienzo vertical (Historia), la vista previa mide 300 px de
  alto, del degradado y de las manchas, y cabe en el móvil.

## Blanco detrás de la vista previa (panel Fondo)

- **e2e:** con el alfa de una parada (o del color base de las manchas) a 0,
  la vista previa es blanca ahí, no del color del panel.

## Presets del Fondo encima de la vista previa, en una fila (`GradientPresets`)

- **unit:** en Manchas, los presets también van encima de la vista previa y
  en una fila.
- **e2e:** la fila de presets no pasa a una segunda línea y se ve media
  casilla al final (escritorio y móvil); desplazarla y pulsar el último
  aplica su degradado.
- **e2e (móvil):** deslizar la fila no mueve ni cierra la hoja.

## Lista de fuentes en dos filas con desplazamiento horizontal (`FontPicker`)

- **e2e:** la lista tiene dos filas y se desplaza en horizontal; ningún
  nombre se monta sobre otro (Press Start 2P, Permanent Marker).
- **e2e (móvil):** deslizar la lista no mueve ni cierra la hoja.
- **e2e:** con el teclado, llevar el foco a una fuente cortada en el borde la
  desplaza hasta verla entera (flechas según la pantalla, `fontGrid.ts`).
- **e2e:** con «Kalam» elegida, al volver a abrir el panel queda en el
  centro de la lista; con «Henny Penny», a la vista al final.
- **e2e (escritorio):** con el panel abierto, elegir otro texto lleva su
  fuente al centro.

## El valor del dial no tapa lo de debajo (`AngleDial`)

- **e2e (móvil):** en el degradado del texto, el texto del ángulo («180°»)
  acaba por encima de la barra de paradas.

## Papelera de «Quitar parada» en el degradado del texto (`TextGradientEditor`)

- **unit:** con dos paradas la papelera está desactivada; con tres quita la
  elegida.
- **e2e (móvil):** en «Fuente y estilo», la barra y la papelera caben en una
  línea.

## Papeleras de «Quitar parada» y «Quitar mancha» (panel Fondo)

- **e2e:** con tres paradas, la papelera junto a la barra quita la elegida y
  el lienzo cambia.
- **e2e:** con 7 manchas y una barra de desplazamiento clásica (311 px por
  dentro), la fila de colores, «+» y la papelera caben en una línea.

## Cónico: repeticiones (panel Fondo)

- **e2e:** con 4 repeticiones, el lienzo tiene el primer color en los cuatro
  ángulos donde empieza cada copia.
- **unit:** cambiar de Cónico a Lineal y volver conserva las repeticiones; el
  lineal no las usa.
- **unit:** arrastrar el slider es un solo paso del historial.

## Cónico: bordes duros (panel Fondo)

- **e2e:** con bordes duros, a ambos lados del corte el lienzo tiene los dos
  colores puros, sin uno intermedio.
- **unit:** con tres paradas o más, cada corte va a mitad de camino entre
  las paradas vecinas, y dos paradas en la misma posición no dejan hueco.
- **unit:** `Checkbox` (nombre accesible, marcada y sin marcar).

## Cónico: presets nuevos (panel Fondo)

- **unit:** elegir «Arcoíris» después de «Rayos» quita las repeticiones y
  los bordes duros (el slider vuelve a 1 y la casilla, sin marcar).
- **e2e:** la miniatura de «Rayos» (CSS) y el lienzo tienen los rayos en los
  mismos ángulos.

## Cónico: espejo (panel Fondo)

- **e2e:** con espejo, el lienzo tiene el mismo color justo a los dos lados
  del ángulo de inicio (sin corte).
- **unit:** espejo con repeticiones: cada copia va y vuelve.

## Degradado de manchas (panel Fondo)

- **e2e:** la imagen exportada (a la resolución de una foto, mayor que la
  del lienzo) tiene las manchas y el grano en el mismo sitio que el lienzo.
- **e2e:** las manchas sobre un video se ven en el MP4 exportado.
- **e2e:** apretar en un hueco de la vista previa lleva ahí la mancha
  elegida; con el color base elegido, no mueve nada.
- **e2e:** el difuminado al 0 % deja manchas con borde, y al 100 % las funde
  (el color entre dos manchas cambia).
- **e2e:** con la base transparente sobre una foto, se ve la foto entre las
  manchas y el grano no la ensucia.
- **e2e (móvil):** la fila de colores cabe en una línea con 7 manchas, y
  arrastrar en la vista previa no mueve la hoja.
- **unit:** «Mezclar» con 7 manchas no deja dos a menos de una distancia
  mínima (con una semilla fija).
- **unit:** un preset elegido desde «Manchas» elige su primera mancha, y
  «Deshacer» devuelve las manchas de antes.

## Degradado de manchas animado (panel Fondo)

- **e2e:** el lienzo se para con un panel que no es Fondo (p. ej. «Más
  opciones») y sigue al cerrarlo, desde el fotograma en que se quedó.
- **e2e:** mientras se dibuja (se aprieta el lienzo), las manchas se quedan
  quietas y siguen al soltar.
- **e2e:** con un video de fondo, las manchas siguen el tiempo del video: se
  paran con él y saltan al deslizar las barras del video.
- **e2e:** con trazos del pincel de desenfoque, lo desenfocado se mueve con
  las manchas.
- **e2e:** si se pierde el contexto WebGL (`WEBGL_lose_context`), el lienzo
  sigue moviéndose (con un contexto nuevo o con el pintor 2D).
- **e2e:** sin WebGL (`getContext("webgl")` devuelve null), las manchas
  animadas se ven y se mueven con el pintor 2D.
- **unit:** elegir un preset con «Animado» lo deja animado, con la velocidad
  y el recorrido de todas que había.
- **unit:** «Velocidad» y «Recorrido» de la mancha elegida solo cambian esa
  mancha; arrastrar un slider es un solo paso de «Deshacer».
- **unit:** con «Estático» no hay sliders de animación, y al volver a
  «Animado» siguen los valores de antes.
- **e2e:** con el panel Fondo animado, abrir el globo de color de una mancha
  no para el lienzo; pasar a «Estático» con un video en marcha lo pausa.
- **e2e (móvil):** con «Animado», el panel se desplaza hasta los sliders
  nuevos y caben en el ancho.
- **e2e:** exportar como «Imagen» unas manchas animadas guarda el fotograma
  que se ve en el lienzo (las manchas en el mismo sitio).
- **e2e:** un video con manchas animadas encima se exporta con las manchas
  moviéndose al ritmo del video (el mismo sitio que en el lienzo en ese
  segundo).
- **e2e:** una foto con manchas animadas (modo de fusión) se exporta como
  video de 15 s con la foto debajo.

## Barra de debajo del elemento seleccionado (Duplicar y Eliminar)

- **e2e:** también sale con una imagen, un GIF y un sticker, y «Duplicar»
  copia el GIF animado.
- **e2e:** un elemento cerca de la barra inferior la lleva encima del marco,
  por encima del asa de girar.
- **e2e:** un texto girado 180° (el asa queda abajo) la lleva debajo del asa.
- **e2e:** se oculta mientras se gira o se escala con las asas, y mientras se
  pellizca el elemento con dos dedos; vuelve al soltar.
- **e2e:** con zoom (rueda o botones) sigue al elemento.
- **e2e:** no se ve mientras se escribe un texto ni con las barras ocultas
  (tecla O).
- **e2e:** la copia sale 24 px de pantalla más abajo y a la derecha también
  con zoom, y Ctrl+Z la quita.
- **unit:** `duplicateSelectedElement` mueve la copia 24 px de pantalla
  según la escala de la vista.

## Voltear un elemento

- **e2e:** un texto volteado se ve en espejo (en pantalla y exportado), y
  otra vez «Voltear» lo devuelve.
- **e2e:** un GIF y un sticker volteados se mueven en espejo, también en el
  video exportado.
- **e2e:** un elemento volteado se gira, se escala, se pellizca y se arrastra
  con el imán como uno sin voltear, y sigue volteado.
- **e2e:** un texto volteado se edita sin espejo y vuelve a salir volteado;
  la vista previa del panel lo muestra sin voltear.
- **e2e:** «Duplicar» copia el volteo, y Ctrl+Z lo deshace en un paso.

## Transición entre el texto del lienzo y el editor

- **e2e:** un texto girado sale girado del lienzo y llega horizontal al
  editor (y al revés al terminar).
- **e2e:** con Escape (cancelar), el editor vuelve animado al texto, que no
  cambia.
- **e2e:** al vaciar un texto y salir, desaparece sin transición.
- **e2e:** con «reducir movimiento» (`page.emulateMedia({ reducedMotion:
"reduce" })`), el editor abre y cierra sin transición.
- **e2e:** mientras el editor vuelve al lienzo, tocar otro texto lo
  selecciona, y el texto que se cerraba aparece al llegar.

## El teclado del móvil no tapa el texto que se escribe

- **e2e:** con el teclado abierto, un texto corto no se mueve (no salta al
  abrirse el teclado).
- **e2e:** si el navegador desplaza la vista (como Safari en iOS,
  `offsetTop` > 0), el editor queda dentro de lo que se ve.
- **e2e:** al editar un texto largo que ya existía, con el teclado abierto,
  se ve el final (donde está el cursor).
- **e2e:** un texto nuevo escrito con el editor subido queda donde se
  escribió.
- **e2e (escritorio):** un texto muy largo, sin teclado, sube y se desplaza
  por dentro en vez de salirse por abajo.

## Un texto nuevo sale sin caja, en blanco o negro

- **e2e:** sobre un fondo oscuro, una foto oscura o un video, sale blanco.
- **e2e:** con zoom en una zona clara de una foto oscura, sale negro.
- **unit:** `readableColorAt` con el centro fuera del documento mira el borde
  más cercano (con un lienzo de mentira).
- **e2e:** al quitar la caja a un texto negro mientras se escribe, la capa
  pasa de oscura a clara.

## Una capa tapa el lienzo mientras se escribe

- **e2e:** con un texto claro la capa es oscura, y con uno oscuro, clara; si
  se cambia el color mientras se escribe, la capa cambia con él.
- **e2e (escritorio):** doble clic sobre un texto ya seleccionado abre el
  editor y no lo cierra el segundo clic.
- **e2e:** tocar la capa confirma el texto y quita la selección; la cabecera
  y las barras siguen funcionando con la capa puesta.

## El texto se edita al tamaño de uno nuevo

- **e2e:** un texto encogido con el slider se edita al tamaño de uno nuevo.
- **e2e:** un texto agrandado con las asas o con el pellizco (escala, no
  tamaño de letra) se edita al tamaño de uno nuevo.
- **e2e:** girar o agrandar un texto largo (de los que llegan al 90 % del
  lienzo) no fija su ancho: al bajar la letra, la caja se encoge.
- **e2e:** un texto con ancho fijo (asas laterales) corta las líneas en el
  editor igual que en el lienzo.
- **e2e:** cambiar el tamaño con el slider mientras se escribe no cambia el
  editor, y al terminar el texto tiene el tamaño nuevo.

## Pellizcar un elemento lo agranda y lo gira

- **e2e:** un pellizco que empieza con los dos dedos en una zona vacía hace
  zoom del lienzo (y no cambia el elemento seleccionado).
- **e2e:** el segundo dedo de un pellizco que cae sobre otro elemento no lo
  selecciona: se pellizca el del primer dedo.
- **e2e:** arrastrar el texto con un dedo y pellizcarlo después deja dos pasos
  en el historial (el arrastre y el pellizco).
- **e2e:** girar los dos dedos sobre el texto seleccionado lo gira.
- **e2e:** pellizcar una imagen, un GIF y un sticker seleccionados (no solo un
  texto).
- **e2e:** un pellizco del elemento se deshace con un solo "Deshacer", y un
  toque con dos dedos sin moverlos no deja ningún paso en el historial.
- **e2e:** al soltar los dedos después del pellizco no se abre el editor del
  texto, y el texto se puede seguir arrastrando con un dedo.
- **e2e:** el pellizco empieza con los dedos fuera del elemento pero cerca
  (margen de 16 px) o con su punto medio encima.

## El selector de color del pincel ya no entra en bucle

- **e2e:** arrastrar rápido por el selector de color del pincel con la página
  ocupada no rompe la app (sin "Maximum update depth exceeded").
  - Para provocarlo hicieron falta commits lentos (un
    `__REACT_DEVTOOLS_GLOBAL_HOOK__` falso cuyo `onCommitFiberRoot` tarda
    ~8 ms) y eventos de ratón enviados por CDP cada 10 ms sin esperar a que se
    procese el anterior. Con `page.mouse` no se reproduce: espera a cada evento.
  - En la reproducción también era lento cada cambio del store (un Redux
    DevTools falso). Los e2e usan el build de producción, donde el store no
    conecta con DevTools: antes de darlo por bueno, comprobar que sin el
    arreglo el test falla.

## Los GIFs se mueven en el lienzo

- **e2e:** dos elementos con el mismo GIF se mueven los dos (comparten el
  decodificador y el canvas).
- **e2e:** con un video de fondo, el GIF se para cuando el video está en pausa
  y cambia de fotograma al deslizar las barras.
- **e2e:** sin `ImageDecoder` (como en Safari; se simula borrándolo con
  `page.addInitScript`), el GIF se inserta quieto (solo se ve rojo) y no hay
  errores en la consola.
- **e2e:** un `.gif` dañado o un PNG renombrado a `.gif` muestra el aviso de
  error o se inserta quieto, y la app sigue funcionando.
- **e2e:** al volver al inicio con un GIF en el lienzo, la animación se para
  (sin `requestAnimationFrame` en marcha).

## La exportación lleva los GIFs en movimiento

Comprobado a mano en Edge (20/11/2026) con un script de Playwright: falta
convertirlo en e2e.

- **e2e:** exportar un video con un GIF encima: en el MP4, el centro del GIF
  es rojo y azul en momentos distintos (cada 0,2 s, como el GIF).
- **e2e:** exportar la imagen de un lienzo con un GIF: sale el fotograma que
  se ve (rojo o azul, no blanco).
- **e2e:** un GIF que no se puede decodificar al exportar sale quieto y la
  exportación termina (`loadImages` en `renderElements.ts`).

## Un lienzo o una foto con GIFs se exportan como imagen o como video

- **e2e:** elegir «Imagen» en el diálogo descarga un PNG con el fotograma que
  se ve (el título pasa a «Exportar imagen» y la extensión a `.png`).
- **e2e:** una foto con un GIF: el video sale del tamaño de la foto reducido
  a Full HD, con la foto de fondo.
- **e2e:** cancelar el video de 15 s a medias: el diálogo se cierra, no se
  descarga nada y el GIF del lienzo vuelve a moverse.
- **e2e (móvil):** si exportar tardó, el paso «El video está listo» y
  «Compartir o guardar» también funcionan con el video de un lienzo.
- **e2e:** sin `ImageDecoder` (Safari simulado), un lienzo con un GIF muestra
  el diálogo de siempre, solo de imagen.
- **unitario:** `encodeFrames` devuelve `unsupported` si no hay códec, y
  `canceled` al abortar (con mediabunny simulado).
- **Rendimiento:** exportar 60 s a 60 fps en un iPhone: cuánto tarda y que la
  memoria aguante (en el ordenador, 25 s con la hora y el clima).
- **Rendimiento:** un lienzo con 20 GIFs en un móvil (CPU ×4 más lenta): que
  la animación no se trabe y cuánto tarda el video de 15 s.

## Los stickers Lottie se insertan y se mueven en el lienzo

- **unitario:** `objectUrlFor` da la misma URL para el mismo contenido (y una
  nueva para otro), y `release` solo suelta una URL nueva.
- **e2e:** un `.json` que no es un sticker, y uno con una imagen externa,
  muestran su aviso («Este archivo no es un sticker animado», «El sticker usa
  archivos externos…») y no se insertan. Comprobado a mano el 20/11/2026.
- **e2e:** insertar dos veces el mismo sticker: los dos se mueven a la vez (el
  mismo reproductor).
- **e2e:** con un video de fondo, el sticker se para con el video en pausa.
- **e2e:** al hacer zoom, el sticker se repinta a más resolución (sin verse
  vacío al cambiar de escalón).
- **e2e:** sin `ImageDecoder` (Safari simulado), el sticker sí se mueve.
- **Rendimiento:** repetir la medición de `docs/gifs-y-stickers.md` (30 copias y 9 distintos,
  móvil con CPU ×4) en un teléfono de verdad.

## Los stickers se pintan en workers

- **unitario:** el pintor del worker (`createWorkerPainter`) pide un fotograma
  a la vez y, de los que se quisieron ver mientras tanto, solo el último.
- **e2e:** más stickers distintos que workers: todos se mueven.
- **e2e:** un sticker con una imagen incrustada, un texto o una máscara de
  luminancia se pinta en la página (sin worker) y se ve.
- **e2e:** si el script del worker no carga, el sticker se pinta en la
  página, y los siguientes también.
- **e2e:** al hacer zoom, un sticker pintado en un worker se repinta a más
  resolución sin verse vacío.
- **unitario:** el lector del worker para exportar (`openWorkerReader`) usa
  una sola vez el fotograma pedido por adelantado; si se pide otro, suelta
  (`close`) el adelantado; y al cerrarlo suelta el que aún no ha llegado.
- **e2e:** exportar el video de un documento de video con un sticker: los
  fotogramas siguen el reloj del video aunque su paso no sea fijo.
- **Safari (iPhone):** con Safari 16.4 o más, los stickers van en workers y
  se ven bien (también los de máscaras de capa); antes de la 16.4, en la página.
- **Rendimiento:** en un móvil de verdad (Android e iPhone), con 8 stickers:
  a cuántos fps se mueve cada uno y cuánto tarda el video de 15 s (antes,
  móvil emulado: ~5 fps y ~42 s). Chrome no frena los workers al emular un
  móvil, así que no se puede medir en el ordenador.

## Los stickers Lottie se exportan

Comprobado a mano en Edge (20/11/2026) con tres stickers reales: la imagen
sale nítida a 1080 × 1080 y el video de 15 s se exporta en 4,5 s.

- **e2e:** exportar como imagen un lienzo con un sticker: sale el fotograma
  que se ve (rojo o azul).
- **e2e:** un video con un sticker encima: en el MP4 el sticker va al ritmo
  del video.
- **e2e:** un sticker que ya no se puede leer al exportar no sale, y la
  exportación termina.
- **unitario:** `stickerSides` (renderElements) usa la copia más grande de
  cada sticker y no pasa de 2048 px.

## «¿Qué puedo insertar?» en el menú «Insertar»

- **e2e (móvil, 320 × 568):** con «Archivos» abierto, la ayuda se desliza
  hasta «Hora»; al abrirla se ve entera, y un toque fuera cierra la ayuda.
- **e2e (escritorio):** añadir una segunda fecha desde el menú deja el foco en
  su panel y, al cerrarlo, vuelve a «Insertar».
- **unitario:** con el teclado, las flechas, Inicio y Fin pasan de un título a
  otro del acordeón, y Enter lo abre y lo cierra.

## La carga de imágenes vive en un solo sitio (`loadImageElement`)

- **e2e:** «Insertar una imagen» (menú «Insertar» de la cabecera) la
  muestra en el lienzo, y la imagen exportada la incluye. Hoy ningún e2e
  inserta una imagen como elemento: solo hay un test unitario que comprueba
  que se abre el selector de archivos.
- **e2e:** insertar dos veces la misma imagen y una que no se puede leer (un
  archivo `.png` que no es una imagen): la segunda muestra el aviso de error y
  la app sigue funcionando.

## Un solo panel «Fuente y estilo»

Comprobado a mano en Edge (390, 320 y 1280 px de ancho) con un script de
Playwright: grosor y alineación quedan en la misma fila en los tres.

- **e2e (móvil):** a 320 px de ancho, Normal/Negrita y la alineación siguen en
  la misma fila y el panel no tiene scroll horizontal.
- **e2e (escritorio):** con el panel abierto (no modal), elegir otro texto
  actualiza el grosor, la alineación y la fuente marcada.
- **Decisión sin tomar:** al abrir el panel se descargan las 18 fuentes aunque
  solo se quiera cambiar la sombra. Si pesa, retrasar la descarga hasta que la
  lista se vea (y entonces, un test que lo compruebe).

## Vista previa del texto en «Fuente y estilo»

Comprobado a mano en Edge (390 y 1280 px de ancho): la vista previa queda fija
al hacer scroll y no asoma nada por encima. Konva no crea un lienzo en jsdom:
los tests de componentes la sustituyen por un marcador.

- **e2e (móvil):** a 320 px de ancho, la vista previa cabe y el texto se ve
  entero.
- **e2e:** un texto largo (más de 3 líneas, o una línea de más de 40 letras)
  muestra las primeras líneas con «…» y se encoge para caber.
- **e2e:** con la sombra al máximo y un contorno grueso, la sombra no se
  recorta por los bordes de la vista previa (`textBleed`).
- **e2e:** al cambiar a una fuente que aún no se ha descargado, la vista
  previa conserva el dibujo anterior y se actualiza al llegar la fuente.
- **Decisión sin tomar:** el color de la sombra no cuenta para elegir el fondo
  (una sombra blanca sobre el fondo blanco no se ve). Si molesta, añadirla a
  `previewBackdrop`.

## El editor de texto sale horizontal y centrado

Comprobado a mano en Edge (390 px) con un texto corto y con uno largo de una
sola línea (se encoge hasta caber, a un 15 % de su tamaño).

- **e2e:** un texto girado (con las asas de la selección) se edita horizontal.
  Hoy el e2e solo mueve el texto, no lo gira.
- **e2e:** un texto más ancho que la pantalla se edita encogido, sin salirse
  por los lados.
- **e2e:** al hacer zoom con el editor abierto, el editor cambia de tamaño y
  sigue centrado.
- **Decisión sin tomar:** en un documento muy apaisado o con una foto de otra
  proporción, el editor puede caer fuera del lienzo, sobre el fondo gris, y un
  texto oscuro no se ve. Una caja de fondo (blanca o gris, como la de la vista
  previa) detrás del editor lo arreglaría.

## Ancho máximo del texto (90 % del lienzo)

Comprobado en el e2e con una sola frase larga (móvil y escritorio).

- **e2e:** exportar una imagen con un texto largo: en el archivo exportado el
  texto también se reparte en líneas y no pasa del 90 % del ancho (la
  exportación y el lienzo comparten `applyTextMaxWidth`, pero hoy ningún e2e
  exporta un texto).
- **e2e:** un lienzo de otra proporción (apaisado o de 1920 px de ancho): el
  tope sigue siendo el 90 % de su ancho.
- **e2e:** acortar un texto largo ya confirmado (volver a editarlo) vuelve a
  encoger su caja, en vez de dejarla al 90 %.
- **Sin decidir:** una palabra más ancha que el 90 % se parte distinto en el
  editor (se sale por el lado, oculta) y en Konva (se parte por letras).

## Hooks genéricos en `src/hooks` (`useResizeObserver`)

- **unit:** llama a la última versión de `onResize` sin crear otro
  observador, y lo desconecta al desmontar.

## El lienzo no se vuelve a renderizar sin cambiar (zoom, trazos)

- **e2e:** con un texto seleccionado (sin el panel abierto), al acercar,
  alejar y desplazar, el marco de selección y sus asas siguen alrededor del
  texto (`useViewTransform`).
- **e2e:** un sticker se vuelve a pintar a más resolución al acercarse
  (cambia de escalón de `stickerResolution`) y no en cada paso del zoom.
- **e2e:** contar los renders de React al hacer zoom y al dibujar un trazo
  (con el gancho de React DevTools, `__REACT_DEVTOOLS_GLOBAL_HOOK__`) y
  comprobar que no se renderiza ningún componente del lienzo.

## Con zoom se llega a cualquier parte del documento (`clampPan`)

- **e2e:** dibujar un trazo cerca de una esquina, acercar hasta ~400 % y
  desplazar con la rueda hasta verlo; la esquina se para en el centro del
  área.
- **e2e (móvil):** lo mismo arrastrando con dos dedos (`pinchView`).
- **unit (`viewStore`):** al cambiar el tamaño de la ventana con zoom, la
  vista no salta a otra parte del documento.

## Grosor y alineación en la barra del texto

- **e2e:** Ctrl/⌘ + B y el botón «Grosor» están en sincronía (tras el atajo,
  el botón dice «Negrita»).
- **e2e:** cambiar la alineación de un texto girado o con ancho fijado con las
  asas; y deshacer tras cambiarla.
- **e2e (escritorio, ventana de 330 px):** las flechas del
  teclado y Mayús + rueda deslizan la barra hasta su último botón.
- **e2e (móvil de 360 px):** deslizar la barra mientras se
  escribe no termina la edición.
- **e2e:** el tooltip del botón «Grosor» muestra su atajo (con ratón).

## Fuente, grosor y tamaño conservan el centro (`editTextStyle`)

- **e2e:** un texto girado y escalado conserva el centro al cambiar el tamaño
  y la fuente (hoy solo se prueba sin giro; el cálculo con giro lo cubre el
  test unitario).
- **e2e:** un texto con ancho fijado con las asas laterales, al cambiar la
  fuente o el tamaño, crece hacia arriba y hacia abajo por igual.
- **e2e:** deshacer tras cambiar el tamaño con el slider (varios pasos)
  devuelve el texto a su tamaño y su sitio en un solo paso.
- **e2e (red lenta):** la primera vez que se elige una fuente que aún no se
  descargó, el cambio se aplica al llegar y el centro se conserva.
- **unit:** `setTextBoxMeasurer` se registra al cargar `EditorShell`.
- **e2e:** el margen de la caja de fondo en un texto girado o con ancho fijado
  conserva el centro; y con el texto ya en varias líneas.
- **e2e:** volver a activar la caja de fondo (tras quitarla) tampoco mueve las
  letras.

## Palabras largas sin espacios en el editor de texto

- **e2e:** un texto con ancho fijado con las asas laterales y una palabra más
  larga que su ancho se parte por letras mientras se escribe.
- **e2e:** una palabra larga después de otras con espacios: pasa a la línea de
  abajo y allí se parte, igual en el editor y en el lienzo.
- **Sin probar en Firefox ni Safari** (los e2e usan Edge): `overflow-wrap:
break-word` es estándar, pero queda por comprobar a mano que las líneas
  coinciden con las del lienzo.

## Un texto editado crece alrededor de su centro (`editedTextPosition`)

- **e2e:** un texto girado y escalado, al escribir más, crece a lo largo de
  su giro y su centro no se mueve.
- **e2e:** al acortar un texto (borrar letras), su centro tampoco se mueve.
- **e2e:** un texto con ancho fijado (asas laterales) que gana una línea
  crece hacia arriba y hacia abajo por igual.
- **e2e:** deshacer después de editar devuelve el texto anterior a su sitio
  en un solo paso.

## La barra y el slider mientras se escribe (`TextEditingControls`)

- **e2e:** cambiar el tamaño o la fuente mientras se escribe un texto que ya
  existía no mueve su centro al terminar.
- **e2e:** el color (globo en escritorio, hoja en el móvil) y el panel
  «Fuente y estilo» se usan mientras se escribe; al cerrar el panel, el foco
  vuelve al editor y se sigue escribiendo.
- **e2e:** con el foco en el slider, tocar fuera o Escape termina y guarda el
  texto; Ctrl/⌘ + D no lo duplica.
- **e2e:** «Insertar» mientras se escribe guarda el texto y termina la
  edición.
- **e2e:** Tab desde el editor llega al slider sin terminar la edición.
- **unit:** `duplicateSelectedElement` no actúa mientras se escribe un texto.

## Tamaño «sm» de `IconButton`

- **e2e:** cuando un componente lo use, el botón mide 32 × 32 px con el icono
  de 18 px centrado, y el foco con teclado se ve completo.

## El menú «Insertar», en la cabecera (`InsertMenu`)

- **e2e:** está en la cabecera, a la derecha del selector de modo, en los
  dos modos, y la barra inferior ya no lo tiene.
- **e2e:** desde Dibujar, cancelar el selector, un archivo que no vale o
  «¿Qué puedo insertar?» no cambian de modo.
- **e2e:** tocarlo mientras se escribe guarda el texto, termina la edición y
  abre el menú.
- **e2e (móvil, 360 px):** la cabecera cabe en una fila en modo Texto.
- **e2e (móvil, 320 y 360 px):** en todos los diseños, ningún dibujo tapa el
  nombre de su opción y la rejilla se desliza hasta «Fecha».
- **e2e:** en un video, Clima ocupa el sitio de Audio: no queda hueco.
- **e2e (PWA):** con el editor ya abierto una vez, sin conexión salen los
  stickers del menú; y sin abrir el menú solo se han descargado los del
  diseño elegido.
- **unitario:** en Recortes, si la imagen de un nombre no carga, sale escrito.
- **e2e (escritorio):** con un panel lateral abierto (Hora), abrir y cerrar
  «Insertar» no lo cierra.

## «Texto» del selector de modo agrega un texto (`ModeSwitcher`)

- **e2e:** con el teclado, Tab hasta «Texto» y Enter o Espacio agregan un
  texto; las flechas solo mueven el foco.
- **e2e:** pulsar «Texto» con el foco en el slider mientras se escribe guarda
  el texto y no agrega otro.
- **e2e:** pulsar «Texto» mientras otro texto vuelve al lienzo (la
  transición al terminar) no agrega uno nuevo.

## Clic sobre un elemento en modo Dibujar (`elementAtPoint`, `useStageInput`)

- **e2e:** un clic sobre un texto, un GIF o un sticker pasa a modo Texto con
  él seleccionado (hoy se prueba con una imagen; el texto girado se comprobó
  a mano).
- **e2e:** un clic en el lienzo vacío sigue pintando un punto.
- **e2e:** con el lápiz, y un clic largo (más de 300 ms) sobre un elemento
  pinta un punto en vez de seleccionarlo.
- **e2e:** con dos elementos que se tapan, se selecciona el de arriba.

## La barra del modo Texto solo sale con un texto seleccionado (`EditorShell`, `TextToolbar`)

- **e2e:** con una imagen, un GIF o un sticker seleccionado en modo Texto, la
  barra no sale.
- **e2e:** el menú de la vista baja al quitar la selección y sube al
  seleccionar un texto, sin quedar debajo de la barra.

## Botones de los lados de la cabecera: «md» en escritorio, «sm» en el móvil (`EditorHeader`)

- **unit:** con `DESKTOP_QUERY` activa, Deshacer, Rehacer y ⋮ llevan el
  tamaño «md»; sin ella, el «sm». «Actualizar» sigue en «sm» en los dos.
- **e2e:** al pasar el ancho de la ventana por 900 px los botones cambian de
  tamaño y la cabecera no cambia de alto ni tapa el selector de modo.

## `ResponsivePopover` (refactor de `ColorControl`)

- **unit:** `ResponsivePopover` por sí solo: en escritorio, globo con el
  nombre de `label`; en el móvil, hoja con ese título; el botón recibe
  `aria-haspopup="dialog"` en los dos.
- **e2e:** en escritorio, un contenido más alto que el hueco sobre el botón se
  desplaza dentro del globo sin salirse de la ventana.

## En modo Texto, sin selección se vuelve a Dibujar (`modeForSelection`, `deselectingEvents`)

- **e2e:** Esc con un elemento seleccionado pasa a Dibujar.
- **e2e:** «Eliminar» (la papelera) o Supr con el elemento seleccionado pasa a
  Dibujar.
- **e2e:** cancelar un texto nuevo vacío con Escape vuelve a Dibujar.
- **unit:** `discardNewText` en modo Texto vuelve a Dibujar.
- **e2e:** en modo Texto, con otro elemento seleccionado, doble clic sobre un
  texto sin seleccionar abre su editor (los e2e de editar ahora lo
  seleccionan desde Dibujar con dos toques).
- **e2e (móvil):** con otro elemento seleccionado, un dedo arrastra un texto
  sin seleccionar y un segundo dedo, fuera de él, lo agranda (antes lo cubría
  «un dedo arrastra el texto…», que ahora lo selecciona antes).
- **e2e (móvil):** el segundo dedo de un pellizco que cae en el fondo no quita
  la selección ni cambia de modo.

## Pausar GIFs y stickers con un diálogo, panel, menú o globo abierto (`openOverlays`, `pauseAnimations`)

- **e2e:** con un video en marcha, abrir un menú o un diálogo lo pausa, y al
  cerrarlo vuelve a reproducirse; si estaba en pausa, sigue en pausa.
- **e2e (escritorio):** con un panel lateral abierto (pinceles), darle a
  reproducir y luego a pausar; al cerrar el panel, el video no se reproduce
  solo.
- **e2e:** con el diálogo de exportar abierto, la imagen exportada lleva el GIF
  en el mismo fotograma que se ve en el lienzo.
- **e2e:** un GIF también se queda quieto con un menú abierto.
- **e2e (móvil):** una hoja (p. ej. el color del pincel) pausa el sticker, y
  arrastrarla hacia abajo para cerrarla lo pone en marcha.
- **e2e (escritorio):** el globo del color (`ResponsivePopover`) y el panel
  lateral también lo pausan.
- **unit:** `Dialog`, `ConfirmDialog`, `ChoiceMenu` y `ResponsivePopover` se
  cuentan como abiertos (el test cubre `Panel` y `Menu`).
- **unit:** `whileAnyOverlayOpen` llama a `onFirstOpen` enseguida si ya hay
  una capa abierta, y al dejar de escuchar reanuda lo pausado.

## Pausar GIFs y stickers mientras se escribe un texto (`TextEditor`)

- **e2e:** al editar un texto que ya existía (doble clic), el sticker se queda
  quieto, también mientras el editor vuelve al lienzo.
- **e2e (escritorio):** con el panel «Fuente y estilo» abierto mientras se
  escribe, cerrar el panel no pone en marcha el sticker; terminar el texto sí
  (comprobado a mano en Chrome).
- **e2e:** con un video en marcha, escribir un texto lo pausa y terminarlo lo
  vuelve a reproducir.
- **e2e:** un GIF también se queda quieto mientras se escribe.

## Stickers con máscaras de capa en un canvas de CPU (`hasTrackMattes`, `createLottieCanvas`)

- **e2e:** un sticker con máscaras de capa (fixture nuevo, p. ej. un círculo que
  solo se ve dentro de un cuadrado) se ve igual en el lienzo y en la imagen
  exportada.
- **unit:** `createLottieCanvas` pide el contexto con `willReadFrequently`
  solo si el sticker tiene máscaras.

## Sticker con máscaras de capa al cambiar de resolución (`createLottieCanvas`, `resize`)

- **e2e:** con zoom (la resolución pasa a otro escalón), el sticker con máscara
  sigue entero (azul en la franja y rojo encima).
- **e2e:** dos copias del mismo sticker con máscara, una pequeña y otra grande,
  se ven enteras.
- **e2e (escritorio):** con el panel de pinceles abierto (stickers en pausa),
  hacer zoom no deja el sticker vacío.

## GIFs y stickers quietos mientras se aprieta el lienzo (`holdAnimations`, `whilePressed`)

- **e2e:** arrastrar un elemento, sin soltarlo, deja el sticker quieto; también
  pellizcar un elemento (móvil) y girarlo o escalarlo con las asas
  (escritorio).
- **e2e:** con un video en marcha, dibujar no lo pausa; el sticker se queda
  quieto y al soltar salta al tiempo del video.
- **e2e:** un GIF también se queda quieto mientras se dibuja.
- **unit:** `whilePressed` con dos dedos solo avisa al soltar el último;
  `pointercancel` cuenta como soltar; dejar de escuchar con algo apretado lo da
  por soltado.
- **unit:** `holdAnimations` y `pauseAnimations` a la vez: sin video, el reloj
  sigue parado hasta que se quitan los dos.

## Al terminar de escribir se sigue en modo Texto (`TextEditor`)

- **e2e:** un texto que ya existía, vaciado al editarlo, se elimina y se sigue
  en Texto; Deshacer lo recupera.
- **e2e (escritorio):** Ctrl/⌘ + Enter y tocar un botón de la cabecera también
  dejan el texto seleccionado en Texto.
- **e2e (escritorio):** Escape con el foco en un control (p. ej. el slider)
  mientras se escribe quita la selección y pasa a Dibujar, también con un texto
  vacío.
- **e2e:** al terminar, arrastrar el texto (ya seleccionado) lo mueve sin
  tocarlo antes.

## Transición al cambiar de barra (`FooterToolbar`)

- **e2e:** de Texto a Dibujar tocando el fondo con un texto seleccionado (sin
  escribir), solo cambia el tamaño de la cápsula.
- **e2e:** al borrar el texto seleccionado (Supr o la papelera), la cápsula
  empieza con el ancho de la barra de texto, no vacía.
- **e2e:** cambiar la negrita o el tamaño con la barra de texto no arranca
  ninguna transición de vista (`update="none"`).
- **e2e (móvil):** mientras se escribe, mantener apretado «Dibujar» un momento
  antes de soltar: la barra de dibujo ya está durante el toque y solo hay un
  cambio de tamaño (sin salir y volver a entrar).
- **e2e:** con una imagen seleccionada en Texto (sin barra), solo sale la barra
  de dibujo; al seleccionar un texto, solo entra la de texto.
- **e2e:** con «reducir movimiento» (`reducedMotion: "reduce"`), las barras
  cambian sin animación.
- **e2e:** dibujar justo después de cambiar de barra, mientras dura la
  transición, deja el trazo (los toques no se pierden).

## Filtros de foto (panel Fondo, `features/filters`)

- **unit:** sin WebGL (`canPaintFilters` false), la pestaña muestra el aviso
  y no la rejilla; los atajos no hacen nada.
- **unit:** al elegir otro filtro con un animado en pausa, el nuevo sigue en
  pausa (`pausedAt` se conserva).
- **unit:** Restablecer con los ajustes de partida no añade un paso al
  historial.
- **unit:** con un video de fondo no hay pestaña Filtros (`photo.preview` es
  null).
- **unit:** deshacer hasta antes del filtro cambia de pestaña y deja de
  comparar.
- **unit:** `ComparisonOverlay` con las flechas mueve la línea un 1 % (con
  Mayús, un 10 %) y no pasa de 0 ni de 100.
- **unit:** los atajos no actúan con el diálogo de exportar abierto, ni con el
  foco en un campo de texto.
- **unit (`filterWebGl`):** una foto más grande que el lado máximo de la GPU
  se reduce antes de subirla; al perderse el contexto se crea otro.
- **e2e:** un filtro animado en pausa se exporta como imagen (el diálogo no
  ofrece video) y sin pausa, como video.
- **e2e:** con el desenfoque del pincel sobre la foto, el filtro se ve
  desenfocado igual en el lienzo y en la imagen exportada.
- **e2e:** las miniaturas pintan la foto filtrada (no negras ni vacías).
- **e2e (móvil):** al comparar, tocar fuera de la foto no cierra la hoja; al
  dejar de comparar vuelve la hoja entera.
- **e2e:** con zoom, la línea de Comparar sigue a la foto y las etiquetas
  quedan debajo de la cabecera.
- **e2e:** los atajos 1 a 9 y 0, ← → y C con el panel abierto en escritorio.
- **unit (`InfoTooltip`):** con el tooltip abierto, otro clic lo deja abierto;
  Escape y un clic fuera lo cierran sin cerrar el panel.
- **e2e (móvil):** tocar el icono de información abre el tooltip y tocar
  fuera lo cierra; la hoja sigue abierta.

## Filtro «Burbujas» (`editor/engine/filters/bubbles.ts`)

- **unit (`FilterSettings`):** el slider de Tamaño va de ×1 a ×3 en 9 pasos
  y cada paso guarda su multiplicador (×1.2, ×1.5…); Velocidad muestra de
  10 % a 200 %.
- **unit:** Restablecer vuelve a 10 burbujas, ×1.5, velocidad al 100 %,
  balanceo al 80 % y solo hacia arriba.
- **unit (`placeBubble`):** la velocidad general también acelera el balanceo
  (con el balanceo al 200 % y la velocidad al 50 %, se balancea como con los
  dos al 100 %).
- **unit (`placeBubble`):** en cada vuelta entra por otro sitio (la x cambia
  al cruzar el borde); con «Arriba y abajo», las que caen entran por arriba.
- **e2e:** «Burbujas» se exporta como video y el fotograma del principio
  coincide con el lienzo en el mismo segundo.
- **e2e (móvil):** al arrastrar Cantidad, Tamaño o Velocidad la hoja se
  aparta y se ven las burbujas cambiar.
- **e2e:** con Burbujas moviéndose y una foto de más de Full HD (reducida
  en el lienzo), la imagen
  exportada sale a la resolución completa: el borde de una burbuja es igual
  de nítido que con el filtro en pausa.
- **unit (`useBackdropCanvas`):** pinta la capa con `target: "canvas"` (y la
  exportación, con `"export"`).

## Filtro «Luces difusas» (`bokeh` en `editor/engine/filters/shader.ts`)

- **unit (`FilterSettings`):** Tamaño va de ×0.5 a ×2 en 7 pasos;
  Restablecer vuelve a 70 %, ×1, 100 %, 25 % y 40 %.
- **e2e:** con Cantidad al 10 % hay menos luces que al 100 %, y las que se
  ven al 10 % siguen en el mismo sitio al 100 % (con el filtro en pausa).
- **e2e:** con «Oscurecer la foto» al 100 %, fuera de las luces la foto sale
  negra; al 0 %, igual que la original.
- **e2e:** «Luces difusas» se exporta como video y el fotograma del
  principio coincide con el lienzo en el mismo segundo.
- **e2e (móvil):** al arrastrar Cantidad, Tamaño o Desenfoque la hoja se
  aparta y se ven las luces cambiar.
- **unit (panel):** los colores rápidos del selector son los cuatro de
  partida y tocar uno lo pone en esa muestra; Restablecer devuelve los cuatro
  colores; Escape cierra el globo y el foco vuelve a la muestra.
- **e2e:** la miniatura de «Luces difusas» se pinta con los colores
  elegidos, y la imagen exportada también.

## Filtro «Lluvia» (`rain` en `editor/engine/filters/shader.ts`)

- **unit (`FilterSettings`):** Viento muestra «30 % a la izquierda», «0 %» y
  «30 % a la derecha», y guarda de -1 a 1.
- **unit (panel):** con teclado y ratón, la tarjeta de Lluvia lleva el «0» y
  la línea de atajos dice «1 a 9 y 0».
- **e2e:** con Viento al 100 % a la derecha, las rayas bajan hacia la
  derecha (un punto brillante y, más abajo, otro desplazado a la derecha).
- **e2e:** con Relámpagos, en algún momento de los primeros 10 s la foto
  entera se aclara; en pausa, no.
- **e2e:** «Lluvia» se exporta como video y el fotograma del principio
  coincide con el lienzo en el mismo segundo.

## Filtro «Nubes» (`clouds` en `editor/engine/filters/shader.ts`)

- **unit (panel):** con teclado y ratón, la tarjeta de Nubes (la 11.ª) no
  lleva número y las de antes sí (la de Lluvia, el «0»).
- **unit (panel):** ← desde Dibujo lleva a Nubes, y → desde Nubes, a Dibujo.
- **unit (`ChoiceField`):** las flechas cambian de opción en «Dónde
  pasan», y Restablecer vuelve a «Arriba».
- **e2e:** con «Arriba», la mitad de abajo de una foto apaisada queda igual
  que sin filtro; con «Abajo», la de arriba.
- **e2e:** con Viento al 0 %, las nubes no avanzan (su centro de masa no se
  mueve de lado), pero el lienzo sí cambia.
- **e2e:** «Nubes» se exporta como video y el fotograma del principio
  coincide con el lienzo en el mismo segundo.
- **e2e (móvil, 320 px):** las tres opciones de «Dónde pasan» caben sin
  cortarse.
- **e2e:** después de Nubes, otro filtro (Mojado) se ve igual que antes de
  elegirla: la textura de las nubes (unidad 1) no se mezcla con la de la
  foto. Se comprobó a mano con `paintFilterWithWebGl` en Edge.

## Filtro animado quieto con la hoja abierta en el móvil (`FilterEditor`)

- **e2e (móvil):** con la hoja abierta, pausar y reanudar no mueve el
  filtro; al cerrarla, si se dejó en pausa, sigue quieto.
- **e2e (móvil):** con un GIF o un sticker en el lienzo, también quedan
  quietos con la hoja abierta y siguen al cerrarla.
- **e2e (escritorio):** con el panel abierto, un filtro animado se sigue
  moviendo en el lienzo.

## Pantalla completa en el menú de la vista (`ViewMenu`)

- **e2e (escritorio):** «Pantalla completa» la activa y «Salir de la
  pantalla completa» la quita; con un panel abierto, el panel sigue a la
  vista y el documento se vuelve a ajustar.

## «Buscar actualizaciones» en el menú ⋮ (`useCheckForUpdatesItem`)

- **e2e:** con una versión nueva publicada, «Buscar actualizaciones» avisa de
  que se está descargando y al poco aparece «Actualizar» (hace falta servir
  otro `sw.js` en la misma URL).
- **e2e:** sin conexión, avisa «Sin conexión: no se pudo buscar una versión
  nueva» y no se pierde el dibujo.
- **unit:** mientras busca, la opción dice «Buscando actualizaciones…» y está
  deshabilitada.
- **unit:** sin service worker (en desarrollo), el menú ⋮ no tiene la opción.

## «Archivos»: varios a la vez (`useInsertImage`)

- **e2e:** con un archivo que no se puede abrir entre otros dos, se insertan
  los otros dos (en cascada, sin hueco) y sale un solo aviso.
- **unit:** varios archivos que fallan por lo mismo dan un solo aviso; si
  fallan todos, no se inserta nada y la app sigue en Dibujar.
- **e2e:** con zoom, la cascada sigue siendo de 24 px en la pantalla.
- **e2e (móvil):** elegir varios archivos desde el selector del móvil.
- **unit:** al insertar a la vez dos archivos con el mismo contenido, se
  ven los dos (aunque no compartan la URL).

## Cambiar el orden de las manchas arrastrando (`MeshEditor`)

- **e2e (móvil):** deslizar el dedo sobre la fila de colores sin mantenerlo
  pulsado desplaza el panel y no mueve ninguna mancha.
- **e2e:** con las manchas animadas, cambiar el orden también cambia el
  lienzo (WebGL) y el video exportado.
- **e2e:** arrastrar una muestra y soltarla en su mismo sitio no crea un
  paso del historial ni abre su color.
- **unit:** Escape a medio arrastre deja el orden como estaba.
- **unit:** con una sola mancha no aparece la línea que explica el orden.

## «Restablecer» en Lineal, Radial, Cónico y Manchas (`ResetButton`)

- **unit:** en el cónico, restablecer quita Repeticiones, Espejo y Bordes
  duros; en el lineal vuelve al ángulo de «Clásico».
- **unit:** «Restablecer» desactivado en Manchas recién elegidas y en un
  filtro con sus ajustes de partida; se activa al cambiar la opacidad, el
  modo de fusión o un ajuste, y en el cónico al cambiar Repeticiones.
- **unit:** cerrar y abrir el panel no olvida el preset elegido; Deshacer
  devuelve también el `presetId` de antes.
- **e2e:** sobre una foto, restablecer vuelve el modo de fusión a «Normal»
  y el slider de opacidad al 100 %.
- **e2e:** «Deshacer» después de restablecer devuelve los ajustes de antes.
- **e2e (móvil):** el diálogo se ve encima de la hoja del panel y, al
  cancelar, el foco vuelve a «Restablecer».

## «Manchas» aparte del grupo Lineal | Radial | Cónico (`Segmented` con `isApart`)

- **unit:** `Segmented` con una opción `isApart` la deja fuera del fondo gris
  (`.track`) pero en el mismo `radiogroup`.
- **e2e:** con el foco en «Cónico», la flecha derecha lleva a «Manchas» y
  Enter la elige.

## Manchas con su propia opacidad

- **unit:** volver a «Degradado» desde Color o Filtros recupera la opacidad
  y el modo de fusión de la forma que se dejó (Manchas o Lineal, Radial y Cónico).
- **e2e:** el slider de opacidad cambia al pasar de Lineal a Manchas y
  vuelve al volver.
- **unit:** Filtros recupera su propio modo de fusión al volver desde otra
  pestaña; un filtro sin «Modo de fusión» sigue en «Normal».

## El panel se aparta con el foco en «Modo de fusión»

- **unit:** cerrar el panel con el foco en el select deja de apartarlo.
- **e2e (móvil):** con la hoja apartada, el select sigue a la vista y
  elegir un modo lo aplica.

## Botón «Rellenar» en la barra de Dibujar

- **e2e:** con el Desenfoque, «Desenfocar el lienzo» desenfoca la foto
  entera (y en la imagen exportada).
- **e2e:** después de rellenar, el borrador deja ver la foto.
- **e2e:** con un borrador, «Borrar todo el lienzo» quita lo pintado.
- **unit:** el resaltador rellena en su capa (multiplica con la foto).
- **unit:** el nombre del botón cambia con la herramienta activa.

## Tocar fuera de un menú o un globo de color ya no dibuja (`OverlayBackdrop`)

- **e2e:** con la figura de Formas abierta en la biblioteca, tocar el panel
  solo cierra el menú.
- **e2e:** con un menú abierto, tocar otro botón (p. ej. «Fondo») solo
  cierra el menú; el segundo toque abre el panel.
- **unit:** elegir una opción que abre un diálogo (Exportar) quita la capa.
- **e2e (escritorio):** con el globo de una parada abierto, se puede arrastrar
  esa parada (el hueco de la capa) y tocar el lienzo cierra el globo sin
  dibujar.
- **unit:** `OverlayBackdrop` recorta el hueco con el rectángulo del
  elemento y lo vuelve a recortar al cambiar el tamaño de la ventana.

## Bloquear el zoom de pellizco de la página (`blockPinchZoom`)

- **manual (Safari de Mac y iPhone):** pellizcar la interfaz no amplía la
  página (`gesturestart`/`gesturechange`); Playwright no lo simula con Edge.
- **e2e (móvil):** pellizcar sobre el lienzo sigue acercándolo y la página no
  se amplía.
- **unit:** con Ctrl pulsado antes de que la ventana tenga el foco, la
  primera pulsación de otra tecla con Ctrl vuelve a dejar Ctrl + rueda.

## Soltar los archivos insertados que ya no se usan (`watchUnusedFiles`)

- **unit:** un archivo se suelta cuando su paso sale del historial
  (`MAX_HISTORY` cambios después de quitarlo).
- **unit:** `releaseImageAnimation` cierra una animación que aún se estaba
  abriendo, al terminar de abrirse.
- **unit:** un GIF o un sticker cerrado ya no pinta ni avisa (`showFrameAt`
  después de `close`).
- **e2e:** «Borrar todo definitivamente» con un sticker: se suelta su URL y
  el mismo sticker se vuelve a insertar y se mueve (comprobado a mano).
- **e2e:** abrir otra foto desde el inicio suelta los archivos del documento
  anterior.

## Un gesto, un paso del historial (`endMergeOnRelease`)

- **e2e:** las flechas pulsadas con el foco en «Opacidad» son un solo paso;
  al salir el foco (Tab), el siguiente cambio es otro paso.
- **e2e:** dos arrastres seguidos en el selector de color del Fondo son dos
  pasos.
- **e2e:** dos arrastres seguidos del slider de tamaño de un texto son dos
  pasos, también mientras se escribe el texto.
- **unit:** `endMerge` sin un paso abierto no avisa a los suscriptores del
  store.

## «Traer al frente» y «Enviar atrás» en la barra del elemento

- **e2e:** la imagen exportada respeta el orden cambiado.
- **e2e (escritorio):** con el teclado, Enter en «Enviar atrás» deja el foco
  en «Traer al frente».
- **e2e:** seleccionar un elemento de detrás (tocando lo que se ve de él) no
  lo trae al frente.
- **unit:** la barra se vuelve a centrar cuando cambia de ancho
  (`SelectionOverlay`, ResizeObserver; comprobado a mano en escritorio y
  móvil).

## Las muestras de «Manchas» solo se arrastran en horizontal

- **e2e (móvil):** tras mantener pulsada una muestra, arrastrarla hacia abajo
  no la mueve en vertical.
- **e2e:** llevar la muestra más allá del primer o del último color la deja
  en el extremo de la fila, sin salirse.
- **e2e:** con el panel desplazable, arrastrar una muestra hasta su borde no
  lo desplaza.

## El editor de texto dibuja el texto con Konva (`useTextEditorPaint`)

- **e2e:** con un texto que no cabe a lo alto, al desplazarse dentro del
  editor el dibujo se desplaza con él (comprobado a mano en Chrome).
- **e2e:** las letras del dibujo caen bajo las del `textarea` (comprobado a
  mano en Chrome pintando de rojo las del `textarea`).
- **e2e:** un texto vacío dibuja su caja del tamaño del editor.
- **e2e:** el dibujo se ve nítido con un texto agrandado o encogido, y en la
  transición desde el lienzo.
- **e2e:** al cambiar la fuente mientras se escribe, el dibujo pasa a la nueva
  al cargarse.

## Los colores de «Fuente y estilo» se abren en un globo (`ColorField`)

- **e2e:** el color de la parada desde el botón de color de la barra (un
  globo dentro de otro): tocar fuera cierra solo el de dentro (comprobado a
  mano en Chrome).
- **e2e:** el color de la sombra y el de la caja cambian el texto en el
  lienzo.

## Elegir 30 o 60 fps al exportar un video

- **e2e:** un video de 60 fps (hace falta un video de prueba nuevo) muestra
  «30 fps | 60 fps» y, a 30, el MP4 sale con la mitad de fotogramas
  (comprobado a mano en Chrome con un video hecho con mediabunny: 180 → 90).
- **unit:** al cerrar el diálogo y volver a abrirlo vuelve a venir marcada la
  opción alta (comprobado a mano en Chrome).
- **unit:** los fps se leen una sola vez por video: al volver a abrir el
  diálogo no se vuelven a leer; con otro video, sí.
- **unit:** con un original de 40 fps, las opciones son «30 fps | 40 fps»
  (la regla ya la prueba `videoFrameRates.test.ts`; falta en el diálogo).

## Videos largos: el video exportado se escribe en el disco

- **e2e:** con dos pestañas, exportar en una no borra el archivo de la otra
  mientras la otra espera en «El video está listo» (Web Locks).
- **e2e:** cancelar a media exportación deja la carpeta de trabajo vacía.
- **e2e:** un video de más de 2 minutos se rechaza si el navegador no deja
  escribir en el disco (hace falta un video de prueba largo, creado en la
  página con mediabunny).
- **unit:** `scratchFiles` con un OPFS de mentira: `removeUnusedScratchFiles`
  no borra un archivo con candado (ni su `.crswap`), y `remove` suelta el
  candado aunque borrar falle.
- **unit:** `hasFreeSpace` sin `quota` o `usage` supone que cabe.
- **unit:** `useMaxVideoMinutes` cambia de 20 a 10 minutos si cambia
  `(pointer: coarse)`.
- **A mano, en un móvil:** exportar un video de 5 a 10 minutos y compartirlo
  a la galería (Android con Chrome y, si se puede, iPhone con Safari).

## Caja de fondo por líneas

- **e2e:** en el lienzo (con una caja de color oscuro sobre blanco), la caja
  de un texto de varias líneas sigue cada línea, también alineado a la
  izquierda y a la derecha.
- **e2e:** un texto volteado, alineado a la izquierda, lleva los escalones de
  la caja a la izquierda; y la imagen exportada, igual.
- **e2e:** con una línea vacía en medio, la caja no se corta (hay caja a la
  altura de la línea vacía, en el centro).
- **e2e:** con una caja semitransparente, donde se juntan dos líneas no se ve
  más oscuro.
- **unit:** `drawTextLineBackground` con un contexto de mentira: sin relleno
  no dibuja nada, y con relleno recorre las esquinas con `arcTo` y su radio.
- **e2e:** dos líneas de ancho parecido (un escalón de menos de dos radios a
  cada lado) llevan la misma caja, sin curvas pequeñas, en el lienzo y en la
  imagen exportada.
- **e2e:** con «Esquinas» al 100 %, un escalón de una línea de alto se queda
  (las curvas, de media línea) y uno menor se iguala.

## Fondo líquido (cajas de texto que se funden)

- **e2e:** la imagen exportada de dos textos con el efecto, casi juntos, tiene
  el puente entre sus cajas, como el lienzo.
- **e2e:** con tres textos con el efecto, quitárselo al del medio no separa
  al primero y al tercero: si están juntos, siguen fundidos.
- **e2e:** una imagen entre dos textos en el orden de capas queda encima de la
  caja del de abajo y debajo de la del de arriba, y las cajas se siguen
  fundiendo.
- **e2e:** con uno de los dos textos girado o volteado, el puente sigue
  apareciendo entre sus cajas.
- **e2e:** mientras se escribe uno de los textos, el otro conserva su caja (el
  que se escribe sale del grupo) y, al terminar, se vuelven a fundir.
- **e2e:** con el máximo de textos con el efecto (8 en escritorio, 5 en el
  móvil), en otro el botón se ve desactivado y al pulsarlo sale el aviso con
  ese número; «Duplicar» uno de ellos da una copia sin el efecto.
- **e2e:** con WebGL desactivado (Edge con `--disable-webgl2`), el botón
  sale desactivado, al pulsarlo avisa, y las cajas se pintan por separado.
- **unit:** `gooeySceneFunc` sin WebGL 2 (`paintGooeyScene` devuelve `false`)
  pinta cada caja por separado, con su color.
- **unit:** `gooeySceneFunc` pinta la parte de su texto con su índice en la
  escena (`boxIds`); un texto sin contorno queda fuera de la escena sin
  mover los índices de los demás.
- **unit:** `paintGooeyScene` con la misma escena solo copia (no vuelve a
  calcular ni a recortar); con la zona del grupo más grande que las
  texturas, calcula cada parte por separado y la guarda en el atlas; si las
  partes no caben juntas, recorta por trozos (con un WebGL de mentira).
- **unit:** el alcance de cada caja (`boxReaches`) con vecinos encadenados
  (A cerca de B y B cerca de C, A lejos de C): cada una cuenta solo las
  suyas.

### Media resolución durante un gesto

- **e2e:** mientras se arrastra un texto con el efecto, la figura del grupo
  se pinta a media resolución (en el canvas de la capa, bloques de 2 × 2
  iguales) y, al soltar, vuelve a nítida; lo mismo al girarlo con el marco y,
  en el móvil, al pellizcarlo.
- **e2e:** arrastrar un texto sin el efecto (o una imagen) no baja la
  resolución del grupo.
- **e2e:** un pellizco que el sistema interrumpe (`cancel`) devuelve el texto
  a su sitio y la figura nítida.
- **unit:** `endNodeGesture` de otro nodo no termina el gesto en curso (un
  pellizco que suelta un arrastre).
- **unit:** `paintGooeyScene` estira una escena de media resolución al
  doble, sin suavizar, y al cambiar de resolución ajusta el canvas de WebGL
  al atlas (con un WebGL de mentira).

## Los campos de texto en el iPhone

- **e2e (móvil):** ningún campo («Hex», «Modo de fusión», el nombre al
  exportar, los de las notificaciones, la hora…) tiene letra de menos de 16 px:
  Safari de iOS ampliaría la página al tocarlo. El editor de texto no cuenta: lo
  evita el `maximum-scale` de `index.html`.

## «Color principal» y diseños del texto

- **unit:** arrastrar en el selector de «Color principal» es un solo paso del
  historial.
- **e2e:** al abrir la fila de colores con uno del final (Azul marino), ya se
  ve; al pulsar uno medio tapado, la fila se mueve lo justo.
- **e2e:** al elegir otro texto con la fila de colores abierta, marca el suyo.
- **e2e:** «Más colores» mientras se escribe, en el móvil: al cerrar la hoja se
  puede seguir escribiendo.
- **e2e (escritorio):** con las flechas se pasa de un color a otro sin elegirlo,
  y con Intro se elige.
- **e2e:** quitar la caja de fondo en «Fuente y estilo» no mueve el centro del
  texto cuando el color principal iba en ella (las letras cambian de color).
- **e2e:** un dibujo guardado con una versión de antes se ve igual al abrirlo.

## «Color propio» en «Fuente y estilo»

- **unit:** `readableBackdrop` usa el color propio: un texto sin caja con
  color propio claro sale sobre gris oscuro en la vista previa.
- **unit:** «Deshacer» después de activar «Color propio» vuelve al color
  automático.
- **e2e:** el ⓘ se abre al tocarlo en el móvil y se cierra al tocar fuera,
  sin marcar la casilla.
- **e2e:** el color propio sale igual en la imagen exportada.

## «Color propio» y «Degradado» en un grupo

- **unit:** `activeTextFill` da el degradado si un texto tuviera los dos.
- **unit:** pasar de «Degradado» a «Color propio» recupera el último color
  propio, y al volver, el último degradado.
- **e2e (móvil):** el grupo cabe en la hoja y se usa con el dedo.

## Color de la parada en un globo (degradado del texto)

- **unit:** al deshacer con el globo abierto y la parada ya quitada, el globo
  se cierra.
- **e2e:** arrastrar en el selector del globo es un solo paso del historial.

## Capa del resaltador solo cuando se usa

- **e2e:** después de resaltar, elegir otro pincel y deshacer y rehacer
  mantiene la capa (sigue habiendo 5 lienzos) y el trazo se ve.
- **e2e:** un documento nuevo, con otro pincel elegido, vuelve a tener 4
  lienzos; con el resaltador aún elegido, 5.
- **e2e:** un borrador o un desenfoque sin resaltador antes no crean la capa.
- **unit:** `selectNeedsHighlightLayer` es verdadero con el resaltador elegido
  o con trazos suyos, y falso con un borrador sin resaltador antes.
- **e2e:** quitar el relleno de Fondo (después de ponerlo) deja el fondo
  limpio; sin relleno nunca, el lienzo del relleno no se pinta.

## Ajustes de los filtros por niveles en vez de sliders

- **unit:** «Restablecer» vuelve los niveles al de partida (p. ej. Grosor de
  tinta a 70 % después de elegir 100 %).
- **unit:** `Segmented` usa `accessibleLabel` como nombre de la opción y,
  con `isIconOnly`, sigue usando el texto.
- **unit:** Tamaño de Burbujas y de Luces difusas se muestran como «×1.5»,
  y la cantidad de Burbujas como número.
- **e2e (móvil):** las cinco opciones del Viento (Lluvia y Nubes) caben en
  la hoja a 320 px sin salirse de su grupo.

## Con zoom, un texto nuevo mide un 8 % de lo que se ve

- **unit:** `documentSizeInView` usa lo que tapa la cabecera (`insets`) y el
  tamaño del documento del store.
- **e2e:** con un zoom intermedio (p. ej. 200 %), el texto nuevo se ve en
  pantalla más o menos como con el documento ajustado (no en el mínimo).
- **e2e:** con el zoom al máximo, al terminar de escribir el texto queda en
  el lienzo al mismo tamaño que en el editor (no salta).
- **e2e:** editar un texto que ya existe con el zoom al máximo abre el editor
  a un tamaño que cabe en la pantalla.

## Con zoom, una imagen insertada mide como mucho la mitad de lo que se ve

- **e2e:** con el zoom al máximo, un GIF y un sticker Lottie insertados
  tampoco tapan toda la pantalla.
- **e2e:** al insertar varios archivos con el zoom al máximo, la cascada
  sigue separándolos (24 px de pantalla).

## Un dedo que se suelta fuera del lienzo deja de contar (`useStageInput`)

- **e2e (móvil):** después de soltar fuera del lienzo ese dedo, un arrastre
  con un dedo en una zona vacía tampoco hace zoom.
- **e2e (móvil):** un dedo de un pellizco (zoom o del elemento) que se suelta
  sobre una barra termina el pellizco, y el siguiente toque de un dedo no es
  un pellizco.
- **manual (iPhone):** repetir los pasos del arreglo en Safari, que puede
  mandar el `pointerup` al elemento que se quitó en vez del de debajo.

## El pellizco encaja el giro y se pega al lienzo como el arrastre

- **e2e:** con el asa de girar, un elemento puede quedar a 3°; con Mayús va de
  15 en 15 grados.
- **e2e (móvil):** el pellizco pega el texto al centro en vertical, y cerca
  de un borde del lienzo no lo pega (el arrastre con un dedo, sí).
- **e2e (móvil):** mientras se pellizca cerca del centro se ve la guía, y al
  soltar desaparece; al alejar los dedos, el texto se suelta del imán.
- **e2e (móvil):** un pellizco que el sistema cancela quita las guías.
- **e2e:** al arrastrar cerca de un borde, la guía sale solo cuando el elemento
  está en la línea; también con zoom, a los mismos píxeles de pantalla.

## Botón «Contorno» en la barra del texto

- **e2e:** al pulsarlo, el contorno se ve en el lienzo (píxeles del color del
  contorno junto a una letra) y al pulsarlo otra vez desaparece.
- **unit:** activarlo desde la barra se refleja en el interruptor «Contorno»
  de «Fuente y estilo», y al revés.

## Botón «Sombra» en la barra del texto

- **e2e:** al pulsarlo, la sombra se ve en el lienzo y en la imagen exportada,
  y al pulsarlo otra vez desaparece.
- **e2e (imitando a Safari):** con degradado, sombra y emojis, un texto
  agrandado, volteado o con zoom se ve igual que en Edge, también al
  exportarlo.
- **unit:** activarlo desde la barra se refleja en el interruptor «Sombra» de
  «Fuente y estilo», y al revés.

## La capa de los globos de color se ve

- **e2e:** con el globo de una parada abierto, arrastrar la parada la mueve
  (el hueco redondeado deja pasar el toque) y el globo la sigue.
- **e2e:** en «Fondo», al arrastrar en el área de color de un color del fondo
  (`setAdjusting`), la capa deja de oscurecer el lienzo; al soltar, vuelve.
- **unit:** `OverlayBackdrop` sin `isDimmed` (los menús) sigue invisible.
- **e2e (móvil):** un menú dentro de una hoja (p. ej. la figura del pincel
  Formas): tocar fuera lo cierra sin pulsar lo de detrás.

## «Contraste automático» del contorno

- **e2e:** con el contorno activado y caja, al elegir un color principal claro
  las letras se oscurecen y el contorno se ve blanco en el lienzo.
- **e2e:** con «Color propio» amarillo y el contorno activado, el contorno
  se ve negro; al elegir azul marino, blanco.
- **e2e:** una imagen exportada lleva el contorno automático (el mismo color
  que en el lienzo).
- **unit:** `readableBackdrop` con el contorno automático: un texto blanco
  sin caja, con su contorno negro, sale sobre gris oscuro.
- **unit:** con «Contraste automático» desmarcado, deshacer vuelve a
  marcarla (un solo paso del historial).

## Transparencia en la barra de paradas (`GradientStopsBar`)

- **e2e:** con «Viñeta», la parte transparente de la barra se ve con cuadros;
  con «Clásico», la barra no los muestra.

## El color liso del fondo es un rectángulo

- **unit:** `blurLayers` pinta un color con su opacidad y su modo de fusión.

## El color y los degradados empiezan al 50 % sobre una foto o un video

- **unit:** con un video de fondo, el color y el degradado empiezan al 50 %.
- **unit:** en un lienzo en blanco, una muestra de «Color» sigue siendo opaca
  aunque antes se bajara la transparencia.

## Novedades (`release-notes`)

- **e2e (PWA):** a quien ya tenía la app instalada y no tiene nada guardado
  (`localStorage` vacío) le sale el aviso al recargar.
- **e2e:** cerrar el aviso con la X lo quita sin abrir el diálogo, y no vuelve
  al recargar.
- **unit:** si la lista no se puede descargar, `openReleaseNotes` muestra un
  aviso de error, no abre el diálogo y no la da por vista.
- **e2e (móvil, 320 px):** el diálogo cabe en la pantalla y la lista se
  desplaza.

## «Agregar texto», al lado de la barra del texto

- **e2e:** con el teclado (Tab hasta el botón y Enter) se agrega un texto y
  su editor recibe el foco.
- **e2e:** pulsar «Agregar texto» con un texto nuevo vacío en edición lo
  quita y no agrega otro.
- **unit:** «Deshacer» después de «Agregar texto» quita el texto nuevo.
- **e2e (390 px y escritorio):** el botón redondo queda a 8 px de la barra y
  mide lo mismo de alto; los dos juntos van centrados.
- **e2e:** con un video abierto y sin texto seleccionado, la barra de
  reproducción no se mueve (la fila vacía no ocupa sitio).

## «Fondo líquido» desactivado sin caja de fondo

- **e2e:** quitar la caja en «Fuente y estilo» deja «Fondo líquido» desactivado,
  y al pulsarlo sale el aviso; al volver a poner la caja, se puede activar.
- **unit:** un texto con el efecto al que se le quita la caja lo recupera al
  volver a ponerla, y el botón se ve activo otra vez.

## Insertar archivos soltándolos en el editor

- **unit:** el aviso dice «en el video» con un video de fondo y «en la imagen»
  con una foto (`notInsertableMessage` con el fondo de `insertFiles`).
- **e2e:** soltar varios archivos a la vez (una foto, un GIF y un PDF) inserta
  los dos primeros en cascada desde el punto y avisa del PDF.
- **e2e:** soltar sobre la cabecera inserta en el centro de la vista.
- **e2e:** soltar un sticker `.json` lo inserta donde se suelta.

## Pincel «Grafito» (motor de grano)

- **e2e:** la imagen exportada (a la resolución de una foto) lleva el grano en
  el mismo sitio que el lienzo: los huecos del papel coinciden y, reducida al
  tamaño del lienzo, tiene la misma densidad media por zonas.
- **e2e:** con el ratón, un trazo lento sale más oscuro y más grueso que uno
  rápido (presión simulada).
- **e2e:** deshacer y rehacer un trazo de Grafito lo deja igual, píxel a píxel.
- **e2e:** el trazo en vivo queda igual que repintado al soltar (fuera del
  círculo del cursor), también donde se cruza consigo mismo.
- **e2e:** un trazo que cruza el borde entre dos teselas (256 px) no deja
  costura.
- **e2e:** con opacidad 50 %, el trazo no pasa del 50 % aunque se repase dentro
  de él (se compone con su opacidad al final).
- **e2e:** sin `R16F` (sin `EXT_color_buffer_float` ni
  `EXT_color_buffer_half_float`), el trazo sale casi igual que con él, sin
  escalones en los tonos.
- **e2e:** sin WebGL 2, Grafito pinta con sellos redondos, sin errores en la
  consola.
- **e2e:** si la GPU pierde el contexto entre dos trazos, el siguiente se pinta
  y deshacer y rehacer repintan los dos.
- **unit:** con un lápiz real (`pointerType: "pen"`) se usa su presión, no la
  simulada; con el dedo en otro pincel, el trazo no lleva presión.
- **unit:** la punta gira con la dirección del trazo (`heading` de cada sello)
  y el primer sello va a 0.
- **e2e:** la vista previa tiene la misma densidad media a densidad de
  pantalla 1 y 3 (un grano por píxel, con todo su detalle en las dos).
- **e2e:** con un lápiz a presión mínima (0,05), la línea es continua: sin
  tramos sin pintar más largos que su grosor.
- **e2e:** con toda la presión, el papel aún asoma en motas finas (el trazo no
  es un relleno plano), y el borde sale con grano, sin una banda clara
  alrededor.

## Lápiz y Tiza en el motor de grano (`presets.ts`)

- **e2e:** un toque sin arrastrar deja un punto del tamaño del pincel que se
  ve, y queda igual al soltar.
- **e2e:** un trazo de Tiza empieza igual de oscuro que sigue (sin un punto
  oscuro en el inicio), también mientras se dibuja.
- **e2e:** con el ratón, un trazo rápido sale igual de grueso y oscuro que uno
  lento (no simulan la presión).
- **e2e:** repasar con la Tiza va llenando los huecos del papel.

## Las flechas en los sliders de tamaño (`stepSize`)

- **e2e (escritorio):** en el slider lateral, ↑ y ↓ cambian de 1 en 1 px un
  pincel de 5 px; RePág y AvPág lo cambian más.
- **unit:** el slider del texto cambia con las flechas desde el mínimo (8 px).

## «Restablecer» en los ajustes del pincel

- **e2e (móvil):** «Cancelar» o Escape cierran solo la pregunta: la biblioteca
  sigue abierta, con los ajustes como estaban.
- **e2e:** tras restablecer, los trazos ya hechos se ven igual.

## El círculo del tamaño del pincel (`brushCursor.ts`)

- **e2e (escritorio):** con el ratón quieto sobre el lienzo, `]` y Ctrl + «+»
  agrandan el círculo sin moverlo.
- **e2e (móvil):** al apoyar el dedo en el lienzo justo después de soltar la
  barra, el círculo del centro se quita y no sale en el trazo.
- **unit:** en modo Texto, cambiar el tamaño del pincel no enseña el círculo.

## Aerógrafo sin aros (`paper: null` en `presets.ts`)

- **e2e:** ocho trazos superpuestos al 8 % de opacidad dejan un degradado
  continuo: del centro al borde, el tono medio de cada columna no salta más de
  un nivel.
- **e2e:** fuera del trazo no queda ruido: los píxeles de alrededor siguen
  transparentes, también en la imagen exportada.
- **unit:** `getBrushPaper("airbrush")` no da ningún papel, y su vista previa
  se pinta sin esperar a las descargas.

## Vistas previas repartidas en fotogramas (`paintQueue.ts`)

- **e2e:** al abrir la biblioteca, todas las vistas previas acaban pintadas, y
  al cambiar el color se repintan todas.
- **unit:** la vista previa de un pincel de grano espera a su papel; si tarda
  más de 400 ms, se pinta con el generado y otra vez al llegar.

## Papel real de Grafito (`grainPapers`)

- **e2e:** con el service worker, el papel se guarda en la caché «papeles» al
  abrir la biblioteca y, sin conexión, se sigue usando (probado a mano con el
  build).
- **e2e:** si la descarga falla (sin conexión la primera vez), Grafito pinta
  con el papel generado y la biblioteca funciona igual.
- **e2e:** el papel no se descarga hasta abrir la biblioteca (ni al abrir la
  app ni al entrar en «Dibujar»).
- **unit:** `readPaperHeights` rechaza una imagen que no mide 512 × 512.
- **unit:** con el contexto de WebGL perdido y recreado, el documento sigue con
  el mismo papel (se vuelve a subir el fijado).

## Grupos «Básicos» / «Realistas» en la biblioteca de pinceles

- **unit:** con un borrador activo, la biblioteca abre el grupo del último
  pincel de dibujo (si era Grafito, «Realistas»).
- **unit:** cambiar de grupo no cambia el pincel activo (sigue marcado al
  volver a su grupo).
- **e2e (móvil):** el segmento se usa con el dedo y la lista cambia sin
  cerrar la hoja.

## Pincel «Acuarela» (`watercolorShaders`)

- **e2e:** la imagen exportada al doble de resolución se ve igual que el
  lienzo (mismo tono medio y mismo borde oscuro, en proporción).
- **e2e (móvil):** con el dedo, un trazo lento sale más oscuro que uno rápido
  (presión simulada).
- **e2e:** el borde de un trazo sale más oscuro que su centro.
- **e2e:** al rellenar una zona yendo y viniendo sin soltar, no salen rayas
  entre pasada y pasada (el centro de la zona es liso).
- **unit:** en una GPU sin acumulación de media precisión (`RGBA8`), la
  acuarela se sigue pintando (con el borde oscuro).
- **unit:** un punto del documento lee el mismo sitio del ruido de las
  manchas en el lienzo y al exportar al doble (`mottleScale` × escala igual).
- **unit:** dos trazos con semillas distintas leen el ruido de las manchas
  desde sitios distintos; con la misma semilla, desde el mismo.
- **unit:** el ruido que hace ondular el borde (`edgeWaveScale`,
  `edgeWaveShift`) cumple lo mismo que el de las manchas: el mismo sitio en
  el lienzo y al exportar al doble, y otro sitio con otra semilla.
- **e2e:** los lados de un trazo largo no son rectos: su ancho cambia a lo
  largo del trazo (punta en gota y borde que ondula).
- **e2e:** con la punta en gota, un trazo mide de ancho lo mismo que con la
  punta redonda (±5 %): el sello se pinta más grande (`tipSizeScale`).
- **e2e:** la mancha de un toque no es redonda: su contorno se aleja del
  círculo (la punta es una gota, girada al azar en cada trazo).
- **e2e:** al tocar, la mancha sale ya antes de soltar (el primer sello moja
  de más también en el trazo en vivo), y queda igual al soltar.
- **e2e:** un toque sale igual al exportar al doble (en proporción).
- **unit:** con `angleDrift.amount` 0, el giro de los sellos es el mismo en
  todo el trazo (solo el giro al azar de cada trazo).
- **e2e:** con el giro graduado, un trazo sale igual al exportar al doble (en
  proporción): el giro cambia de rumbo cada tamaño del pincel, no cada píxel.

## Pincel «Acuarela húmeda» (`wetWatercolor` en `presets.ts`)

- **e2e (móvil):** su borde es liso también en el móvil (la línea mide lo
  mismo a lo largo). Con el zoom alto, para que la línea tenga píxeles
  suficientes (sin zoom sale de unos pocos; por eso el e2e es solo de
  escritorio).
- **e2e:** el borde no tiene pelusa: fuera de la línea no quedan píxeles
  sueltos con pintura.
- **e2e:** al exportar al doble, el borde sigue liso y suave, en proporción.
- **e2e:** con el dedo o el ratón, un trazo lento sale más grueso que uno
  rápido (la presión simulada cambia el tamaño, de 0,35 a 1).
- **e2e:** un toque sin arrastrar deja una mancha redonda, de borde limpio.

## Pincel «Mezclar con agua» (`smudge.ts`, `wetBlender` en `presets.ts`)

- **e2e:** al exportar al doble, lo mezclado se ve igual que en el lienzo, en
  proporción (el recuadro de la carga y el difuminado crecen con la escala).
- **e2e:** con colores muy transparentes y muchas pasadas por el mismo sitio,
  el color no se oscurece ni se aclara poco a poco (el redondeo a 8 bits).
- **e2e:** un trazo que entra en la pintura desde el papel en blanco la aclara
  un poco al entrar, y uno que sale de la pintura la lleva al papel.
- **e2e:** al soltar, lo único que cambia respecto a lo que se veía es el
  final del trazo (el tramo que el estabilizador alcanza al soltar).
- **e2e:** el mezclador no cambia el resaltador ni el fondo: solo la capa de
  pintura.
- **e2e:** lo mezclado tiene el contorno irregular de la gota de la Acuarela
  (no es redondo), y su ancho cambia a lo largo del trazo al girar la gota.
- **e2e:** al pasar del mezclador a otro pincel, «Rellenar» vuelve a estar
  activo y a rellenar.
- **e2e (móvil):** al tocar «Rellenar» con el mezclador no pasa nada (sin
  ratón, el tooltip no sale).

## Pinceles de tinta (`inkEngine.ts`, `roundTip.ts` y `flatTip.ts`)

- **e2e:** un toque con la Pluma deja en el lienzo un punto del tamaño del
  pincel.
- **e2e (móvil):** a la misma velocidad del dedo, la Pluma sale igual de
  gruesa en la pantalla con el zoom lejos que cerca.
- **e2e:** lo que se ve al arrastrar es idéntico a lo que queda al soltar
  (Pluma, Resaltador, Caligrafía y Borrador duro, comparando píxeles).
- **e2e:** al exportar al doble, los bordes del Resaltador y de la Caligrafía
  salen lisos, sin escalones.
- **unit:** `rectAround` da null si todo cae fuera del canvas, y se recorta a
  él si cae a medias.
- **unit:** `fewestSteps` no se separa de la curva más de lo pedido.

## El trazo llega hasta el puntero (`liveRenderer.ts`, `dabLiveRenderer.ts`)

- **e2e:** también con el Aerógrafo, el Neón, el Lápiz y el Desenfoque, y al
  soltar no cambia (con un margen de 4 niveles en el Neón y de 2 en el Lápiz y
  el Aerógrafo por el redondeo a 8 bits).
- **e2e:** con la estabilización al máximo, girar el puntero alrededor del
  final del trazo no deja restos de los finales anteriores.
- **e2e:** con «Mezclar con agua», al soltar se mezcla también el tramo hasta el
  puntero.
- **unit:** `strokeSession`: si el puntero se mueve dentro de la cuerda, el
  trazo no tiene puntos nuevos, pero su final lo sigue.

## Soltar pintura quieto (`buildsUp`, `sprayWhileStill.ts`)

- **e2e:** el Aerógrafo mantenido 2 s deja una mancha más oscura que con 0,3 s,
  sin aros alrededor.
- **e2e (móvil):** un pellizco no deja pintura: si el segundo dedo llega antes de
  300 ms, el trazo se descarta con lo que haya soltado.
- **e2e:** con la estabilización al máximo, al quedarse quieto el trazo llega
  hasta el puntero y suelta la pintura ahí.
- **unit:** `strokeSession`: al soltar o cancelar el trazo, el temporizador se
  para.

## Salpicaduras del Spray (`spatterTip.ts`)

- **e2e:** al exportar al doble, las gotas caen en el mismo sitio que en el
  lienzo.
- **e2e:** deshacer y rehacer un trazo de Spray lo deja igual, píxel a píxel.
- **unit:** `tipSide` no pasa de 512 px en una salpicadura.

## Neón en dos capas (`dabRenderer.ts`)

- **e2e:** donde el trazo se cruza, el núcleo sigue blanco (no se tiñe con el
  halo de la segunda pasada).
- **e2e:** lo que se ve al arrastrar queda igual al soltar (con un margen de 3
  niveles por el redondeo a 8 bits).

## Asas laterales de un texto (`textSideHandles.ts`, `textWidthLimits.ts`)

- **e2e:** con el asa izquierda, el lado derecho no se mueve; también con el
  texto girado 90°.
- **e2e:** con «Contorno», al estrechar y ensanchar del todo, el lado contrario
  vuelve al mismo sitio (sin desviarse).
- **e2e:** un texto agrandado con las asas de las esquinas no pasa, con las
  laterales, del 90 % del ancho del lienzo.
- **e2e:** una palabra más ancha que el máximo no se parte: el asa no cambia
  el texto.
- **e2e:** una palabra con guion se parte después del guion al estrechar.

## Límites del slider de tamaño de texto (`textSizeRange`)

- **e2e:** en una foto grande (p. ej. 4000 × 3000) el máximo del slider es
  750 px, y en una «Historia» (1080 × 1920), 270 px.
- **e2e:** un texto de antes más grande que el máximo no encoge con la flecha
  hacia arriba, y con la de abajo entra en el rango.
- **e2e:** un texto nuevo con el zoom al máximo empieza en el mínimo del
  slider (el 2 % del documento entero).

## Audio en la foto y el lienzo

- **unit:** `discardNewText` no se salta un cambio del audio hecho mientras
  se escribía el texto (lo quita con `removeElement`, como un cambio de la
  capa de color).
- **e2e:** `readAudioInfo` de un archivo sin metadatos da título, artista y
  carátula null, y de uno con carátula, la imagen con su tipo.
- **e2e:** `readAudioWaveform` deja de leer y devuelve null al abortarla.
- **e2e:** `renderAudioWindow` de un audio con 6 canales sale en estéreo.
- **e2e:** «Quitar audio» cierra el panel, y «Deshacer» devuelve el audio
  con su trozo y su volumen.
- **e2e:** ⏸ y ▶ siguen donde se quedó el audio en el panel y en la píldora
  (la línea azul no salta); al mover la onda, empieza desde el inicio.
- **e2e:** la línea azul arrastrada mientras suena: sigue sonando y salta al
  soltarla; no pasa de los bordes del trozo; con la línea al final, el asa
  se puede agarrar, y en un audio de menos de 15 s también se arrastra.
- **e2e:** un toque fuera de la ventana hace que el trozo vuelva a empezar, y
  tocar la onda mientras se desliza solo la para.
- **manual (iPhone):** la línea azul se agarra bien con el dedo, y arrastrar la
  onda cerca de ella no la mueve sin querer.
- **unit:** exportar un video mientras suena lo deja en pausa, y ▶ sigue desde
  ahí preparando otra vez el trozo.
- **e2e:** «Cambiar audio» sustituye el archivo en un solo paso del
  historial.
- **e2e:** arrastrada, el asa no pasa de 60 s ni del final de la canción, y
  cabe en la hoja en un móvil de 320 px; Inicio la lleva a 15 s.
- **e2e:** el teclado de la onda: Inicio, Fin y Mayús + flecha (10 s).
- **e2e:** un audio de menos de 15 s sale entero, sin asa ni mapa pequeño,
  con «Los audios de menos de 15 s se usan enteros.».
- **e2e:** un archivo sin sonido, uno que no se puede leer y uno de más de
  20 min dan su aviso y no cambian el documento.
- **e2e:** con un video abierto, el menú Insertar no tiene «Audio».
- **e2e:** el volumen: el icono cambia con el nivel y arrastrar el slider es
  un solo paso del historial.
- **e2e (móvil):** arrastrar la onda con el dedo y soltarla rápido la
  desliza un poco más, todo en un solo paso del historial.
- **e2e:** abrir una foto nueva o «Borrar todo definitivamente» quita el
  audio y la píldora.
- **e2e:** la píldora debajo de «Actualizar» cuando hay una versión nueva.
- **e2e:** en otra pestaña el sonido se pausa (de la píldora y del panel) y al
  volver sigue donde estaba; volver e irse enseguida no lo para.
- **e2e:** si el navegador no deja reanudar el sonido al volver, el botón pasa
  a ▶ en 1 s, y tocarlo lo hace sonar.
- **e2e:** en otra ventana, el clima se para en el lienzo y en su panel;
  exportar un video termina aunque se esté fuera.
- **e2e:** un audio de menos de 15 s: el video dura lo que el audio.
- **e2e:** un lienzo con un GIF y audio deja elegir los fps y el video dura
  lo que el trozo.
- **e2e:** el sonido del video es el del trozo elegido (fuerte al empezar si
  el trozo empieza en la parte fuerte) y con el volumen a 0, en silencio.
- **e2e:** con audio, «Imagen» exporta la imagen de siempre.
- **e2e:** sin AAC ni Opus (simulando `AudioEncoder` sin soporte), el video
  sale sin sonido con el aviso «El video se exportó sin sonido».
- **e2e:** exportar para el sonido del panel abierto (en escritorio).

## La tarjeta de la canción

- **e2e:** cada estilo en cada color se pinta como en los bocetos (una
  captura de cada uno), también sin carátula.
- **e2e:** un título largo se desliza en el lienzo y en el video exportado.
- **e2e:** con una Polaroid quieta (título corto), el video va a 30 fps sin
  preguntar; con un título largo, deja elegir los fps.
- **e2e:** «Quitar audio» quita la tarjeta y «Deshacer» devuelve las dos.
- **e2e:** el color elegido en la lista de «Claro» u «Oscuro» se ve en la
  tarjeta del lienzo y en la imagen exportada, y es un paso del historial.
- **e2e:** «Sin tarjeta» la quita; «Color» cambia su color en un paso del
  historial.
- **e2e:** mientras suena el audio, la barra del Reproductor marca el
  segundo que se oye.
- **e2e:** cambiar de estilo una tarjeta girada no mueve su centro.
- **e2e:** la imagen exportada muestra la tarjeta como se ve.
- **e2e (móvil):** una tarjeta nueva sale encima de la hoja del panel y
  dentro del documento.
- **unit:** `addAudioWaveform` no cambia un audio que ya tiene su onda.
- **e2e:** las barras de la Píldora saltan con cada golpe, en el lienzo mientras
  suena y en el video exportado.
- **e2e:** en un video con el audio recortado, la barra del Reproductor está a 0
  antes de que entre, avanza mientras suena y se queda al final, igual en el
  lienzo y en el MP4.
- **e2e:** en un video, quitar el audio esconde la tarjeta y deshacer la devuelve.
- **e2e (móvil, 320 px):** el volumen, deshacer, el disco, la papelera y los
  botones de la vista caben en una fila.

## El panel de la notificación

- **e2e:** con el panel abierto, la notificación se repite en el lienzo (la
  cápsula se ve, se va y vuelve) y «Ver de nuevo» la empieza otra vez.
- **e2e:** «Empieza cargando» muestra el círculo y «Guardando…» antes del
  mensaje; «Cuánto carga» alarga la barra de «Tiempo».
- **e2e:** borrar el título avisa «El título es obligatorio.» y, al cerrar
  el panel (o al elegir otra en la barra), vuelve el de antes.
- **e2e:** cambiar de tipo cambia los textos que no se tocaron y deja los
  escritos.
- **e2e:** cada posición la lleva a su esquina; las de abajo se abren hacia
  arriba.
- **e2e:** «Oscuro» y otro tono cambian el color en el lienzo; al cambiar
  de tipo, el tono se queda en la misma posición (el segundo verde pasa a
  ser el segundo rojo).
- **e2e:** «Quitar la 2» quita la del medio sin mover las demás, y el panel
  pasa a la anterior.
- **e2e:** con 10 notificaciones, «Notificación» y «Añadir otra
  después» se desactivan y lo dice el aviso.
- **e2e:** con un audio de 30 s, «Tiempo que se queda» no pasa de lo que
  cabe y lo dice («Puede quedarse hasta…»); si no queda sitio para otra,
  «Añadir otra después» se desactiva.
- **e2e:** en un video, abrir el panel pausa el video, y al cerrarlo el video
  salta al momento en que la notificación ya está abierta.
- **e2e:** el ▶ de su barra (en un lienzo sin audio) las muestra una detrás
  de otra y se para al final, y al darle otra vez vuelve a empezar; con audio
  o en un video no sale.
- **e2e (móvil):** con la hoja abierta, el documento se ajusta encima de
  ella; al cerrarla vuelve a ocupar la pantalla.
- **e2e:** tocar la notificación seleccionada abre su panel.
- **unit:** `placeAfterLast` prueba con lo que se queda y luego con lo
  mínimo, y da null con 10 o sin sitio.
- **unit:** `timingBarPercent` va de 0 a 100 por las cuatro partes de la
  barra y da null después de irse.
- **unit:** `formatClock` y `formatSeconds` (décimas con coma, «0:09»,
  «1:10,5»).
- **e2e:** «Ninguno» pinta el título sin icono, del color del texto, y
  esconde los tonos; empezar cargando y acabar en Ninguno quita el círculo.
- **e2e:** «Color de fondo» pinta el fondo del tono (vivo con Claro, intenso
  con Oscuro) y el texto en negro o blanco; con Ninguno, enseña sus tonos.
- **unit:** `SwitchRow`: tocar la etiqueta cambia el interruptor.
- **e2e:** «Mover antes» con el teclado en la 2 la pasa a la 1 y el foco va a
  «Mover después»; en el móvil, la fila de botones se desliza de lado.
- **e2e:** al tocar el bloque de otra notificación con el panel abierto, sigue
  en la misma pestaña (el de exportar lo comprobaba con «Añadir otra
  después», que ahora vuelve a «Mensaje»).
- **unit:** `swapWithNeighbor` con audio: mover la última no se sale del
  trozo, y devuelve null en los extremos.

## La notificación en la exportación

- **e2e:** la imagen exportada de una foto o un lienzo muestra la
  notificación elegida, abierta (y no las otras).
- **e2e:** en un video con notificaciones, el MP4 exportado muestra cada una
  en su segundo del video, y la imagen exportada, la de ese momento.
- **e2e:** con audio, el video dura lo que el trozo, y una notificación que
  no cabe entera se corta al final.
- **e2e:** una notificación que empieza cargando sale con el círculo en el
  video exportado antes del mensaje.
- **unit:** `notificationAt` (justo al empezar, justo al terminar y en el
  hueco entre dos) y `lastNotificationEnd`.
- **unit:** `animationVideoSeconds` con audio, sin audio con notificaciones
  y sin nada.

## El sticker de clima

- **e2e:** cada uno de los 8 diseños se pinta en el lienzo (no sale vacío
  ni del color del diseño sencillo).
- **unit/e2e:** sin WebGL (o sin GPU) sale el diseño sencillo, con su color
  y su icono, en el lienzo, en las cards del panel y al exportar.
- **e2e:** con el clima «Quieto» (y nada más que se mueva), «Exportar» da
  una imagen sin preguntar, con su momento fijo (en Tormenta, el
  relámpago).
- **e2e:** en un video, el clima sigue el tiempo del video: en dos momentos
  del video exportado la escena es distinta, y con el video en pausa se
  queda quieto.
- **e2e:** el «±» cambia el signo sin quitar el foco al campo, y se
  desactiva con −80 °C (80 °C no se permite).
- **e2e:** escribir varias cifras seguidas y «Deshacer» vuelve a la
  temperatura de antes en un solo paso.
- **unit:** si la GPU pierde el contexto, el pintor crea otro y sigue
  pintando.
- **e2e (móvil):** con la hoja abierta, el documento se ajusta encima de
  ella y el clima nuevo se ve entero; al cerrarla, vuelve a ocupar la
  pantalla.
- **e2e (escritorio):** el clima nuevo sale a la izquierda del panel
  lateral, sin que lo tape.
- **e2e:** con el panel abierto, el sticker del lienzo no se mueve y la
  vista previa sí.
- **e2e:** tocar el clima seleccionado abre su panel, y «Editar el clima»
  también.
- **e2e:** «Deshacer» justo después de añadirlo lo quita y cierra el panel.
- **e2e:** con el campo vacío, la imagen y el video exportados salen sin
  temperatura, y las cards del panel también; con solo el «−», igual, y al
  salir del campo se queda vacío.
- **unit:** con el navegador en `en-US`, empieza a 75 °F.
- **e2e:** con Nieve y 6 °C (o 42 °F), el sticker sale sin temperatura y la
  nota dice «hasta 5 °C» («hasta 41 °F»); con 5 °C, la lleva y no hay nota.
- **e2e:** con 20 °C, la card de Nieve sale sin número y las demás con él; al
  elegir Nieve sale la nota, y al volver a Soleado se va.
- **e2e:** la imagen y el video exportados de Soleado a −11 °C salen sin
  temperatura.
- **a mano:** el teclado del iPhone con el «±», y el coste de la escena
  animada en el iPhone y en un Android lento.

## Los paneles «Hora» y «Fecha»

- **e2e:** con el navegador en inglés de Estados Unidos o en español de
  México, una hora nueva sale en 12 h; en español de España, en 24 h.
- **e2e:** una segunda hora copia el diseño, el color y el formato de la
  anterior, y sale movida (no encima); una segunda fecha, igual.
- **e2e:** en un video, «Insertar» tiene «Hora» y «Fecha», y
  el sticker se pone y abre su panel.
- **e2e:** el lápiz de la barra («Editar la hora», «Editar la fecha») abre el
  panel del sticker seleccionado; con otro elemento no sale.
- **e2e:** lo escrito seguido en la hora y los minutos se deshace de una vez.
- **e2e:** con el campo de la hora o de los minutos vacío, al salir vuelve el
  número del sticker.
- **e2e:** en el campo de la fecha, escribir el año a mano no cambia el
  sticker hasta que la fecha es válida, y una fecha fuera de 1900–2100 no se
  aplica.
- **e2e:** al cambiar de diseño, el centro del sticker queda en su sitio
  (también girado).
- **e2e:** en el móvil, el documento se achica encima de la hoja y el
  sticker nuevo se ve entero.
- **unit:** `TimeDatePanel` muestra «Formato» y «Movimiento» solo en la hora,
  y «a. m. | p. m.» solo en 12 h.
- **unit:** los nombres de los colores de cada diseño llegan al lector de
  pantalla y cambian con el diseño.

## La hora y la fecha en la exportación

- **e2e:** en el video exportado, una hora «Animado» sale en su sitio y sus
  dos puntos parpadean (fotogramas con y sin ellos).
- **e2e:** en un video abierto, la hora y la fecha salen en el video
  exportado, en su sitio y a su tamaño.
- **e2e:** con una hora «Quieto», el diálogo de exportar es «Exportar
  imagen» (sin elegir video); con una «Animado», deja elegir imagen o video.
- **e2e:** «Sello», «Neón» y «Agujas» se ven igual en el lienzo y en la
  imagen exportada (la tinta, el brillo y las sombras, a la resolución de
  salida).

## El guardado automático

- **e2e:** recargar mientras se escribe un texto conserva lo escrito.
- **e2e:** el audio de una foto sigue después de recargar: suena, se ve su
  onda y sale en el video exportado.
- **e2e:** dos pestañas con un dibujo cada una: al recargar, cada una ofrece
  el suyo.
- **e2e:** un video recargado se puede exportar, con su sonido.
- **e2e:** sin espacio y con el móvil tumbado, el aviso y el menú ⋮ caben en
  la pantalla y las opciones se desplazan.
- **e2e:** sin espacio, un sticker que no cabe pone el aviso en ⋮, y al
  borrarlo se quita.
- **unit:** `openPendingDrawing` avisa si el dibujo no se puede abrir, y
  «Seguir editando» sigue ahí.
- **unit:** un dibujo guardado sin un pincel que se añadió después se abre
  con los ajustes de partida de ese pincel.

## Un solo panel abierto

- **e2e:** en escritorio, con «Clima» abierto, tocar la tarjeta de la canción
  abre Audio y suena; tocar el clima vuelve a «Clima» y se para.

## Un dedo que Safari no avisa de que se soltó (`whilePressed`)

- **e2e:** tras seleccionar lo escrito (con los avisos de soltar tirados, como
  en el e2e de la barra), un sticker animado vuelve a moverse al terminar.

## La copia de «Sello»

- **e2e:** arrastrar una fecha «Sello» no escribe letras en el lienzo
  (contando las llamadas a `fillText`), y al agrandarla, girarla o hacer zoom
  acaba igual que pintada directamente.
- **e2e:** la miniatura de «Seguir editando» lleva el «Sello» nítido.

## Tocar un sticker cambia su diseño

- **e2e:** tocar la hora y la fecha ya seleccionadas cambia su diseño, y la
  notificación pasa a Oscuro, sin abrir su panel (el clima ya se prueba).
- **e2e:** en escritorio, con el panel abierto, tocar el sticker marca el
  diseño nuevo en el panel.
- **e2e:** arrastrar un sticker ya seleccionado lo mueve sin cambiar su
  diseño.

## Borrar el dibujo y borrar todo

- **e2e:** en escritorio, con el panel de una notificación (o del clima, la
  hora o la fecha) abierto, «Borrar el dibujo» lo cierra y Deshacer trae el
  elemento sin reabrir el panel.
- **unit:** con un video, «Borrar todo definitivamente» dice «El video se
  queda.», y en un lienzo en blanco no dice nada de eso.

## La fila de fuentes (`FontRow`)

Comprobado a mano en Edge (390 y 1280 px de ancho) con un script de Playwright:
pulsar una fuente, la rueda, las flechas, los dos extremos y elegirla en el
panel con la fila abierta.

- **e2e:** elegir otro texto con la fila abierta la lleva a su fuente, sin
  cambiar la del texto; y al girar el móvil, la elegida sigue en el centro.
- **e2e (escritorio):** cada flecha pasa a la fuente de al lado, y desde la
  última no vuelve a la primera.
- **unit (`useWheelRow`):** si una fuente tarda en descargarse y se elige otra, la
  primera no se aplica al llegar.

## Los filtros de texto

Comprobado a mano en Edge (390 y 1100 px de ancho) con scripts de Playwright:
los doce con contorno, degradado, transparencia, sombra, emojis, girados y
volteados; que cada uno cierra su vuelta de 15 s; el editor quieto y en
movimiento con la fila abierta; y los fotogramas de un video exportado.

- **e2e:** en el video exportado, un texto con filtro cambia de un segundo a
  otro, y el segundo 0 y el 15 son iguales.
- **e2e:** mientras se escribe, el filtro está quieto; con la fila abierta se
  mueve, y al cerrarla se para.
- **e2e:** pellizcar un texto con filtro lo estira y, al soltar, sale nítido.
- **e2e:** duplicar un texto copia su filtro; un texto nuevo no lo lleva.
- **e2e:** un dibujo guardado con un filtro se abre con él.
- **unit:** con «Color propio» o un degradado, el filtro usa el del texto, y con
  el automático, el suyo.
- **unit:** si la GPU pierde el contexto, los textos se pintan con el nuevo.
- **unit:** aunque el tiempo avance mientras se dibuja la capa, los filtros se
  pintan una sola vez por dibujo.
- **e2e:** la miniatura de «Seguir editando» muestra el filtro.
- **manual (iPhone y Android):** varios textos con filtro a la vez van fluidos,
  también al arrastrarlos y con «Fondo desenfocado» o «Fondo líquido».

## La animación de entrada de los textos

Comprobado a mano en Edge (390, 320 y 1280 px de ancho) con scripts de
Playwright: las doce con contorno, sombra, degradado, emojis, árabe, girados y
volteados; con filtro, «Fondo líquido» y «Fondo desenfocado»; la caja que crece;
los fotogramas de un video exportado, y la fluidez con la CPU 6 veces más lenta.

- **e2e:** al reproducir el video o el audio, el texto entra desde el segundo 0;
  en pausa, o al tocar el lienzo, está entero.
- **e2e:** al deslizar la fila, la animación empieza cuando se para, y no una por
  cada opción que pasa.
- **e2e:** un texto con filtro también entra, en el lienzo y en el video.
- **e2e:** el último fotograma de la entrada, en el video, es igual al texto
  quieto.
- **e2e:** la miniatura de «Seguir editando», sacada mientras entra un texto, lo
  muestra entero, con y sin filtro.
- **e2e:** la caja que crece, en el lienzo y en el video, también volteada y con
  «Fondo desenfocado»; con «Fondo líquido» está entera desde el principio.
- **e2e:** un video con una notificación y un texto que tarda más dura hasta 1 s
  después de que entra, y el diálogo lo dice.
- **e2e:** un texto en árabe entra desde la derecha, por palabras.
- **e2e:** mientras se escribe, un texto que no cabe entra desde el principio;
  tocarlo para poner el cursor, o terminar de escribir a mitad, lo deja entero.
- **e2e (móvil):** a 320 px, los ocho botones de debajo de un texto con animación
  caben en la barra.
- **e2e:** duplicar un texto copia su animación; un texto nuevo no la lleva.
- **e2e:** un dibujo guardado con una animación se abre con ella.
- **unit (`useTextPreview`):** la vista previa entra al cambiar un ajuste, y no al
  abrir el panel ni al elegir otro texto.
- **manual (iPhone y Android):** varios textos largos entrando a la vez van
  fluidos; al elegir una mientras se escribe, el teclado no se cierra.

## El teclado del móvil no tapa los diálogos

- **e2e (móvil):** lo mismo en «Exportar video» (más alto, con los fps) y con el
  móvil en horizontal, donde el diálogo no cabe ni sin teclado.
- **e2e (móvil):** si el navegador además mueve la vista (`offsetTop` mayor que
  0), el diálogo sigue centrado en lo que se ve.
- **manual (iPhone):** al cerrar el teclado, el diálogo vuelve al centro.

## El nombre de la fuente en el botón «Fuente»

- **e2e (escritorio):** ninguna de las fuentes de la lista sobresale del botón ni
  acaba en «…» (avisa al añadir una con un nombre muy largo).

## Interletrado

- **e2e:** la imagen exportada de un texto con interletrado, sombra y degradado se
  ve igual que el lienzo, también volteado.
- **e2e:** al escribir, el cursor cae entre las letras dibujadas (textarea y dibujo
  coinciden), con interletrado positivo y negativo.
- **manual (iPhone con iOS anterior al 18.4):** el slider separa las letras y el
  cursor cae en su sitio.

## Marcos de foto

- **unit:** `openPhotoFrames` con más de 10 fotos pone 10 y avisa; con una
  rota o un archivo que no es una foto, avisa y pone las demás.
- **unit:** el segundo marco copia el diseño y el color del primero, y no cae
  encima.
- **unit:** `visibleDocumentBesidePanel` con zoom, y con el documento fuera
  de la vista.
- **e2e (móvil):** en una pantalla baja, el menú «Insertar» se desliza hasta
  «Hora» y «Fecha».
- **e2e:** «Marco» también sale en un video.
- **unit:** «Usar en todos» no sale con 3 marcos; con 4 pregunta, cambia los
  demás sin mover su centro y se deshace de una vez.
- **unit:** «Cambiar foto» deja el título, el marco y el color, y empieza de
  nuevo el recorte y la fecha; con un archivo roto, avisa y no cambia nada.
- **unit:** `DateInput` vacío: en el marco quita la fecha; en el sticker de
  fecha, al salir vuelve la que había.
- **e2e:** arrastrar la vista previa y «Acercar la foto» son un paso del
  historial cada uno, y el lienzo cambia igual que la vista previa.

## La cuadrícula

- **e2e:** en un video, al reproducirlo no cambia de color, y al pararlo en una
  parte oscura pasa a blanca.
- **e2e:** no sale en el MP4 ni en la miniatura de «Seguir editando».
- **e2e (móvil):** con la cuadrícula activa se dibuja, se arrastra un elemento y
  se pellizca igual.
- **unit:** `useGridTone` espera a que se deje de arrastrar un color del fondo.
- **manual (iPhone):** las líneas se ven nítidas al hacer zoom, y el zoom va
  fluido.

## Fondo desenfocado (caja de los textos)

- **e2e:** con una foto insertada debajo de la caja, también se desenfoca; al
  enviarla al frente, no.
- **e2e:** un trazo que pasa por debajo de la caja se desenfoca mientras se
  dibuja, y «Deshacer» lo quita también de dentro de la caja.
- **e2e:** el resaltador se multiplica también dentro de la caja.
- **e2e:** un texto girado y volteado recorta el desenfoque con la forma de su
  caja.
- **e2e:** en un video, la caja sigue al fotograma, en el lienzo y en el MP4.
- **e2e:** la miniatura de «Seguir editando» lleva el desenfoque.
- **unit:** `useBlurBackdrop` no escucha a las capas sin ningún texto con el
  efecto, y con la vista en movimiento espera 100 ms.
- **unit:** una copia («Duplicar») lo conserva; un texto nuevo no lo hereda.
- **e2e (móvil):** al arrastrar «Intensidad», el panel se aparta y se ve el
  lienzo; al soltar, vuelve.
- **unit:** «Restablecer» devuelve la intensidad y deja el botón como estaba.
- **manual (Android):** arrastrar, pellizcar y reproducir un video con 1 y con 5
  textos, y con ellos encima de una foto insertada (en un iPhone 15 Pro va
  bien).
