# Pendientes

Mejoras opcionales e ideas guardadas al terminar el plan de 8 fases (15/11/2026). **Ninguna se empieza sin la autorización del dueño del proyecto.** Al hacer un punto, se quita de esta lista.

## Mejoras opcionales

1. **Exigir los checks de CI en `dev` y `main`.** Se hace en GitHub: _Settings → Branches_, _Require status checks to pass_.
2. **Dependabot también para los paquetes de npm.** Una vez al mes, agrupado, solo versiones de más de 14 días (`cooldown`) y con PRs a `dev`. Hoy solo actualiza las acciones del workflow.
3. **Actualizaciones de npm que aún no cumplen las 2 semanas** (al 15/11/2026; antes de instalar, preguntar):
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

6. **Que un sticker lento se pinte menos veces.** El pintado por turnos (`lottieSticker.ts`) da 8 ms por frame a los stickers, pero siempre pinta al menos uno, aunque tarde mucho más. Un sticker que tarda 50 ms en pintarse se pinta igual en cada frame, y la página no atiende el trazo, el arrastre ni los paneles. Pasó con un sticker con máscaras de capa (arreglado aparte el 03/12/2026: su canvas va en la CPU), pero puede pasar con otros pesados, p. ej. con muchísimas formas.
   - **Arreglo:** que el tiempo de más quede como deuda. Si pintar un sticker tardó 40 ms, los siguientes frames no pintan stickers hasta pagarla (8 ms por frame), así la app siempre tiene tiempo.
   - **Se ve:** los stickers normales no cambian. Los muy pesados, en un móvil lento, se ven a menos fotogramas por segundo, pero todo lo demás va fluido.
   - **Ya hecho aparte** (03/12/2026): mientras se aprieta el lienzo (dibujar, arrastrar, pellizcar), los GIFs y los stickers se quedan quietos (`holdAnimations`), y con un panel abierto se pausan. Este punto sigue haciendo falta para el resto del tiempo: un sticker pesado que se reproduce mientras se usan los botones o la barra de herramientas.
   - **Descartado por ahora** (03/12/2026): pintarlos en un _worker_ (la versión para _worker_ de lottie-web usa `eval`, y hacerlo con la versión sin `eval` es un trabajo grande).

7. **Memoria y repintado de los lienzos: para investigar** (12/12/2026). Medido con el volcado de memoria de Chrome (_memory-infra_; ventana de 1536 × 770, densidad 1,25, lienzo en blanco «Pantalla»): cada capa de Konva ocupa 7 MB. Un lienzo solo reserva memoria cuando se pinta o se limpia por primera vez, así que los rasters de pintura y resaltador y el del trazo en curso no ocupan nada hasta el primer trazo. Desde el 12/12/2026 la capa del resaltador se monta al elegirlo (`HighlightLayer.tsx`) y el relleno de Fondo no se limpia si nunca se pintó: el lienzo en blanco pasó de 42,3 a 28,2 MB. Hoy no hay ningún problema medido; si un móvil se queda sin memoria (Safari tiene un tope para el total de los lienzos), se mide allí primero. De menos a más trabajo:
   1. **Comprobar si los trazos usan `getCoalescedEvents()`.** Recoge todos los puntos del puntero, no uno por fotograma: mejor calidad del trazo, no menos memoria.
   2. **Rasters por rectángulos sucios o por teselas** (como Krita o Photoshop): una capa vacía no ocupa nada y un trazo solo repinta lo que toca. Refactor grande del motor de pinceles.
   3. **Un solo lienzo WebGL en lugar de Konva** (como Figma o Photoshop web): cada capa como una textura y los modos de fusión en un shader. Supone reescribir el núcleo; Konva fue una decisión del plan aprobado.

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

### Ideas para el video

Recomendadas al hacer la primera versión (abrir, reproducir y exportar, 17/11/2026), de menos a más trabajo:

1. **Guardar el fotograma actual como imagen.** Casi gratis: la exportación de imagen ya sabe componer un fotograma.
2. **Exportar sin sonido.** Una opción en el diálogo de exportar.
3. **Arrastrar o pegar un video en el inicio**, como una foto. Pequeño, pero cambia el texto del aviso al arrastrar.
4. **Elegir la resolución y la calidad** al exportar. Pequeño; el 4K necesita además trabajo de memoria.
5. **Recortar el inicio y el fin** (lo más útil de todo). Medio: mediabunny lo trae, pero empezar más tarde obliga a volver a codificar el sonido, y algunos navegadores (Firefox, Linux) no tienen codificador AAC.
6. **Videos de más de 2 minutos.** Medio: escribir el MP4 en disco mientras se exporta (OPFS) en lugar de en memoria.
7. **Girar o recortar el encuadre.** Medio: cambia el tamaño del documento.
8. **Filtros de color sobre el video.** De medio a grande: un filtro por fotograma. Los filtros de foto (`editor/engine/filters/`, WebGL) ya existen; faltaría pasarles cada fotograma del video.
9. **Textos y dibujos con tiempo** (p. ej. un texto del segundo 3 al 8). Grande: cada elemento necesita su intervalo y hace falta una línea de tiempo.
