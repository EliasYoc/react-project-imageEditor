# Editor de imágenes

Editor de imágenes en el navegador: dibuja con pinceles, añade texto e imágenes y aplica colores o degradados de fondo (o encima de una foto, como un filtro).

Producción: https://editoryoc.vercel.app/

<img width="1264" alt="Captura de pantalla 2023-01-29 a la(s) 17 31 29" src="https://user-images.githubusercontent.com/64809211/215362310-aefbfe15-f129-4357-8af3-e5865edf8f15.png">

## Requisitos

- Node.js 24 LTS (la versión está en `.nvmrc`). Con nvm-windows:

  ```sh
  nvm install 24
  nvm use 24
  ```

## Scripts

| Comando                 | Qué hace                                                                 |
| ----------------------- | ------------------------------------------------------------------------ |
| `npm install`           | Instala las dependencias                                                 |
| `npm run dev`           | Servidor de desarrollo en http://localhost:5173                          |
| `npm run dev -- --host` | Igual, pero accesible desde el móvil en la misma red                     |
| `npm run build`         | Build de producción en `build/` (la carpeta que publica Vercel)          |
| `npm run preview`       | Sirve el build de producción para probarlo                               |
| `npm test`              | Tests con Vitest (modo watch; `npx vitest run` para una sola pasada)     |
| `npm run lint`          | ESLint                                                                   |
| `npm run typecheck`     | Revisa los tipos de TypeScript                                           |
| `npm run check`         | Formato + lint + tipos + tests (lo que debe pasar antes de abrir una PR) |
| `npm run test:e2e`      | Tests de punta a punta con Playwright (ver [Tests e2e](#tests-e2e))      |
| `npm run test:e2e:ui`   | Igual, en la interfaz de Playwright: paso a paso y con capturas          |
| `npm run size`          | Presupuesto de tamaño del JS (después de `npm run build`)                |
| `npm run format`        | Formatea el código con Prettier                                          |

## Estructura

```
src/
  app/          Shell de la app: inicio + editor (EditorShell, que se carga bajo demanda)
  editor/       Núcleo del editor
    model/      Tipos del documento (TypeScript)
    store/      Store de Zustand: la única fuente de verdad del documento y su historial
    engine/     Motor puro, sin React ni nodos de Konva: vista, raster con checkpoints, puntero
      brushes/  Motor de pinceles: tinta (perfect-freehand), sellos, desenfoque, estabilizador, presets
    elements/   Textos e imágenes: fuentes, configuración de nodos de Konva, imán, caché de imágenes, GIFs animados
    stage/      Lienzo con Konva (react-konva): capas, elementos, editor de texto y entrada del puntero
  features/     Una carpeta por función: home, editor-header, drawing, text, images, backdrop, filters, export, shortcuts, update, video, view.
                Dentro, el código va por tipo (components/, hooks/, utils/, constants/), solo con las
                subcarpetas que tienen algo; con varios componentes, cada uno va en su carpeta con su CSS; los tests
                de la función quedan en su raíz
  components/   ui/: primitivas accesibles (Button, Panel, Dialog, Menu, Segmented, CardSection, AngleDial, GradientStopsBar, ColorField, ProgressBar, ToggleSection, Checkbox, Kbd, SliderBar, sliders, ColorControl, ColorButton, ColorPicker, ResponsivePopover, Tooltip…)
  styles/       tokens.css (colores, espacios, capas) y CSS global
  lib/          Utilidades puras
e2e/            Tests de punta a punta (Playwright) y sus archivos de prueba (fixtures/)
```

### Quién importa a quién

Las carpetas van por capas, y las importaciones solo van **hacia abajo**:

```
app/                            junta las features en la app
  ↓
features/                       las funciones de la app, con su interfaz
  ↓
editor/  components/ui/         el núcleo y las primitivas de la interfaz
  ↓
hooks/   lib/                   lo genérico: no sabe nada del editor ni de las features
```

- **Una feature puede usar** el núcleo (`editor/`), `components/`, `hooks/` y `lib/`. Pero nada de eso puede usar una feature: a las features solo las importa `app/`, y siempre por su `index.ts`.
- **Por qué:** si el núcleo importara una feature, cada uno dependería del otro. Ya no se podría entender, probar ni cambiar el núcleo por separado, y cambiar una pantalla podría romper el lienzo. Con las dependencias en una sola dirección, borrar o rehacer una feature no toca el núcleo.
- **Dónde va algo que usa el núcleo:** si el núcleo necesita una función, esa función no puede estar en `features/`. Va en `editor/` si es del editor, o en `lib/` (o `hooks/`, si es un hook) si es genérica. Por ejemplo, la caja de fondo por líneas (`lib/textLineBackground`) la dibuja `editor/elements/nodeConfig.ts`, así que está en `lib/`. Además, como solo depende de Konva, se puede llevar a otro proyecto.
- **`lib/` y `hooks/`** no importan nada de la app. La única excepción son algunos tipos del modelo (`editor/model/types`) en `lib/`.
- **El núcleo y `components/ui`** se usan entre sí en algún punto concreto (los colores del modelo, el aviso de que un panel está abierto). Ninguno de los dos importa features.

## Cómo funciona el lienzo

- Todo el dibujo se guarda en **coordenadas del documento** (píxeles de la imagen), nunca de la pantalla. `editor/engine/viewport.ts` convierte entre ambas.
- Un **trazo es un vector** (puntos con presión + pincel). La pantalla muestra un raster en caché (`PaintRaster`) que se pone al día solo cuando cambia el store; al exportar, los trazos se vuelven a pintar a la resolución de la foto original.
- **Deshacer/rehacer** guarda versiones del log (que es inmutable, así que solo copia referencias). El raster guarda una copia cada 20 trazos para no repintar todo al deshacer.
- La entrada usa **Pointer Events** (ratón, dedo y lápiz con el mismo código). `editor/stage/useStageInput.ts` decide si un puntero dibuja, desplaza o hace zoom.
- Los **textos e imágenes** también son nodos de Konva en coordenadas del documento (posición, giro y escala). `editor/elements/nodeConfig.ts` traduce cada elemento a Konva; lo usan el lienzo y la exportación, así que lo que se ve es lo que se exporta (texto vectorial, nítido a la resolución de la foto). Mover, girar, escalar o cambiar el estilo de un elemento es un paso del historial.
- **Debajo del elemento seleccionado** (texto, imagen, GIF o sticker) flota una barra con **Voltear**, **Fondo líquido** (solo en un texto, ver más abajo), **Traer al frente**, **Enviar atrás**, **Duplicar** (también Ctrl/⌘ + D) y **Eliminar** (también Supr) (`features/text`, `ElementActions`). La coloca `editor/stage/SelectionOverlay.tsx`: sigue el marco de selección fuera de React (cada vez que Konva dibuja su capa, también con zoom) y, si debajo la taparía la barra inferior, pasa encima del marco y de su asa de girar (`placeSelectionBar`). Se oculta mientras se aprieta el lienzo (arrastrar, girar o escalar con las asas, pellizcar) y vuelve al soltar; tampoco se ve mientras se escribe un texto. Con las barras ocultas sigue a la vista. La copia es igual que el original, sale 24 px de pantalla más abajo y a la derecha, por encima de los demás y seleccionada, en un solo paso del historial.
- **Traer al frente** y **Enviar atrás** cambian el orden de los elementos: el seleccionado pasa delante o detrás de todos los demás, en un paso del historial. Siempre quedan encima del dibujo. Cada botón solo sale si hace algo: con un solo elemento no sale ninguno. Seleccionar un elemento no cambia su orden; uno nuevo (insertado, escrito o duplicado) va delante de todos. Si se pulsa con el teclado, el foco pasa al botón contrario, que aparece en ese momento.
- **Voltear** pone el elemento en espejo, de izquierda a derecha, sin moverlo ni cambiar su giro (`isFlipped`, un paso del historial; otra vez lo devuelve). No se voltea el nodo sino lo que se pinta: `nodeConfig.ts` le da un `sceneFunc` que dibuja la imagen o las letras en espejo dentro de su misma caja. Con una escala negativa en el nodo, el marco de selección de Konva convierte el espejo en un giro de 180° al usar las asas; así, el marco, el imán, el pellizco y las medidas del texto no cambian. El lienzo y la exportación comparten esa configuración, así que se exporta volteado. En un texto, el degradado y la caja de fondo se voltean con las letras (con las líneas alineadas a un lado, la caja no es simétrica), y la sombra sigue hacia abajo a la derecha. Mientras se escribe, el editor y la vista previa del panel muestran el texto sin voltear, para que se lea.
- La **vista** (zoom y desplazamiento) vive en su propio store (`editor/stage/viewStore.ts`): no es parte del dibujo ni del historial.

## Pinceles

Hay dos motores en `editor/engine/brushes/`:

- **Tinta** (Pluma, Marcador): perfect-freehand calcula el contorno del trazo y se rellena. El grosor sigue la presión del lápiz o, con ratón y dedo, la velocidad.
- **Sellos** (Lápiz, Tiza, Aerógrafo, Spray, Resaltador, Caligrafía, Neón, Formas, Desenfoque y los borradores): se estampa una punta a lo largo del recorrido, con espaciado, flujo, dureza, curvas de presión y variación aleatoria. Las puntas se dibujan una vez por color y tamaño y se guardan (`tips.ts`): estampar es copiar una imagen.

Cada trazo se pinta primero en un **búfer** y luego se compone con su **opacidad** y su **modo de fusión**: un marcador semitransparente no se oscurece donde se cruza consigo mismo, pero sí sobre otro trazo. La variación aleatoria usa una **semilla** guardada en el trazo, así que se repinta siempre igual (al deshacer o al exportar). El **estabilizador** (una "cuerda" medida en píxeles de pantalla) se aplica al capturar los puntos.

Los presets están en `presets.ts`: cambiar uno cambia cómo se ven los trazos ya hechos.

El **resaltador** tiene su propia capa (`layers.ts`), entre el fondo y la pintura, que se **multiplica** con la foto (en el lienzo con `mix-blend-mode: multiply`; al exportar, con el mismo modo). Así tiñe la foto como un rotulador real en vez de verse como un color translúcido. Los borradores borran en todas las capas, y el resaltador queda siempre **debajo de la tinta**, aunque se pinte después (como al subrayar un texto impreso).

Tres de los pinceles de sellos tienen algo propio:

- **Formas** estampa figuras separadas (el espaciado es mayor que el tamaño): círculos, cuadrados, triángulos, estrellas o una mezcla. La figura se elige con el botón **⋮** de su tarjeta en la biblioteca y **se guarda en el trazo**; en la mezcla, la de cada sello sale de la semilla del sello. Por eso deshacer, rehacer y exportar repiten las mismas figuras.
- **Neón** es un halo del color del trazo con un núcleo blanco encima. El halo de un sello teñiría el núcleo de los anteriores, así que después de cada halo se repasa el núcleo de los últimos sellos. Se hace sello a sello: el trazo queda igual pintado en vivo, por partes, que repintado de una vez.
- **Desenfoque** no pinta con color: su forma es una máscara, y su opacidad, la intensidad.
  - **Qué desenfoca:** la foto, la capa de color y lo ya pintado, resaltador incluido. Los textos y las imágenes añadidas quedan nítidos (son otra capa). El borrador lo quita, y se puede seguir pintando encima.
  - **Cómo:** la pintura y el resaltador se desenfocan **en el sitio** al soltar el trazo (`paint.ts`). El fondo no es un raster de trazos, así que guarda una **máscara** y una copia desenfocada de sí mismo, y se muestra esa copia solo donde hay máscara (`editor/stage/backgroundBlur.ts`). Al cambiar el fondo se rehace la copia; los trazos no se repintan. Con un video de fondo, eso pasa en cada fotograma (ver [Video](#video)).
  - **Por qué es barato** (`blur.ts`): se desenfoca una **copia reducida** (hasta que el radio queda en 4 px) con el filtro `Blur` de Konva y se dibuja ampliada. El radio es un 2 % del lado corto, así que cuesta casi lo mismo en un lienzo pequeño que al exportar una foto de 12 MP, y se ve igual. Mientras se arrastra no se desenfoca nada: los sellos nuevos **revelan** una copia de todo lo visible que se desenfocó una vez, al empezar el trazo.
  - **Medido** en Edge, en un lienzo de 2048 × 2048: 0,4 ms por movimiento del puntero (igual que el Aerógrafo), 13 ms una vez al empezar el trazo y 17 ms una vez al soltarlo. No crea ningún canvas hasta que se usa por primera vez.

El botón **Rellenar** (bote de pintura, junto al borrador) aplica la herramienta activa a **todo el lienzo** de una vez: un pincel lo cubre con su color y su opacidad, el Desenfoque lo desenfoca todo y un borrador lo borra todo. Es un trazo más (`isFill`, sin puntos): su forma es todo el canvas (`renderStroke`), así que pasa por las mismas capas, se deshace y se exporta como cualquier trazo. Lo que se pinte después queda encima, y el borrador abre huecos por los que se ve la foto.

Al pulsar el botón del pincel activo se abre la **biblioteca**: los ajustes del pincel actual (tamaño, opacidad y estabilización; cada preset recuerda los suyos) y todos los presets con una **vista previa real**, pintada con el mismo motor que el lienzo, con el color y los ajustes actuales.

## Uso

| Acción                       | Ratón / teclado                                                                       | Pantalla táctil                         |
| ---------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------- |
| Dibujar                      | Clic izquierdo y arrastrar                                                            | Un dedo o el lápiz                      |
| Seleccionar un elemento      | Clic encima (en modo Dibujar, pasa a modo Texto; arrastrar sobre él dibuja)           | Tocarlo (ídem)                          |
| Quitar la selección          | Clic en el fondo o Esc (en modo Texto, pasa a modo Dibujar; ese clic no dibuja)       | Tocar el fondo (ídem)                   |
| Acercar / alejar             | Ctrl/⌘ + rueda (o pellizco del trackpad), Ctrl/⌘ + = / −, o menú …                    | Pellizcar con dos dedos o menú …        |
| Desplazar                    | Rueda, espacio + arrastrar o botón central                                            | Arrastrar con dos dedos                 |
| Ajustar a la pantalla        | Ctrl/⌘ + 0 o menú … → "Ajustar a la pantalla"                                         | Doble toque con dos dedos o menú …      |
| Ocultar las barras           | O (otra vez para mostrarlas), o el botón del ojo junto al menú … (abajo a la derecha) | Botón del ojo junto al menú …           |
| Pantalla completa            | Menú … → "Pantalla completa" (la del navegador; otra vez para salir, o Esc)           | Menú … (no en el Safari del iPhone)     |
| Deshacer / rehacer           | Ctrl/⌘ + Z / Ctrl/⌘ + Shift + Z (o Ctrl + Y)                                          | Botones de la cabecera                  |
| Agrandar y girar un elemento | Asas del marco de selección (modo Texto)                                              | Pellizcar el elemento ya seleccionado   |
| Editar un texto              | Doble clic, o clic en un texto ya seleccionado                                        | Tocar un texto ya seleccionado          |
| Eliminar un elemento         | Supr / Retroceso, o la papelera de debajo del elemento (modo Texto)                   | La papelera de debajo del elemento      |
| Duplicar un elemento         | Ctrl/⌘ + D, o el botón «Duplicar» de debajo del elemento (modo Texto)                 | Botón «Duplicar» de debajo del elemento |
| Voltear un elemento (espejo) | Botón «Voltear» de debajo del elemento (modo Texto)                                   | Igual                                   |
| Cambiar el orden             | Botones «Traer al frente» y «Enviar atrás» de debajo del elemento (modo Texto)        | Igual                                   |
| Negrita                      | Ctrl/⌘ + B (modo Texto) o el botón «Grosor» de la barra                               | Botón «Grosor» de la barra              |
| Alinear el texto             | Botón de alineación de la barra: centrado → izquierda → derecha                       | Igual                                   |
| Pincel / borrador            | B / E (pulsa el botón activo para elegir otro preset)                                 | Barra inferior                          |
| Figura de "Formas"           | Botón ⋮ de su tarjeta, en la biblioteca de pinceles                                   | Igual                                   |
| Tamaño del pincel            | [ / ], o el slider del borde izquierdo (se despliega al pasar el ratón)               | Tocar el slider del borde izquierdo     |
| Exportar                     | Ctrl/⌘ + S o menú ⋮ → "Exportar" (Enter en el diálogo)                                | Menú ⋮ → "Exportar"                     |
| Volver al inicio             | Menú ⋮ → "Volver al inicio" (el dibujo se conserva)                                   | Igual                                   |
| Borrar el dibujo             | Menú ⋮ → "Borrar el dibujo" (se puede deshacer)                                       | Igual                                   |
| Borrar todo                  | Menú ⋮ → "Borrar todo definitivamente" (también el color de fondo; no se deshace)     | Igual                                   |
| Cerrar un panel              | Escape o ✕                                                                            | ✕, tocar fuera o deslizar abajo         |
| Lista de atajos              | ? (o menú ⋮ → "Atajos de teclado")                                                    | —                                       |
| Abrir una foto               | En el inicio: botón, arrastrarla a la ventana o Ctrl/⌘ + V                            | Botón "Abrir una foto"                  |
| Abrir un video               | En el inicio: botón "Agregar video"                                                   | Igual                                   |
| Reproducir / pausar          | K, o el botón de la barra de reproducción (encima de las herramientas)                | Botón de la barra de reproducción       |
| Ir a otro momento            | Arrastrar la barra de tiempo, o con el foco en ella: flechas, Inicio y Fin            | Arrastrar la barra de tiempo            |

El zoom funciona en modo Dibujar y en modo Texto. En modo Texto, un dedo mueve el elemento y dos dedos hacen zoom. Al exportar desde el móvil se abre la hoja de "Compartir" del sistema. Con un video abierto, Exportar guarda el video en MP4 (ver [Video](#video)).

## Inicio y avisos

- **Pantalla de inicio** (`features/home/components/HomeScreen.tsx`):
  - **Seguir editando**, si ya hay un documento;
  - **Abrir una foto**, con el botón, arrastrándola a la ventana o pegándola;
  - **Agregar video**, con el botón (ver [Video](#video));
  - **Lienzo en blanco** en tres tamaños: Pantalla, Historia 1080×1920 y Horizontal 1920×1080.
  - **Lienzos por red social**, una sección cada una (`home/constants/canvasPresets.ts`): Instagram, Facebook, WhatsApp, Telegram, X y YouTube. Cada título lleva el logo de la red (`home/constants/networkIcons.ts`: trazados de simple-icons, licencia CC0, sin instalar nada). Ningún tamaño se repite en el inicio (un test lo vigila): las historias y el estado usan «Historia».
- **Empezar otro documento** borra el actual y su historial (`newDocument` / `loadPhoto`). Si tenía algo (un dibujo, una foto, un video o un fondo), se pide confirmación antes.
- **Soltar un archivo** sobre la app nunca hace que el navegador lo abra (y se salga del editor).
- **Avisos** (`components/ui/Toast`, Radix Toast):
  - `toast.success(…)` y `toast.error(…)` desde cualquier parte;
  - se usan al descargar la imagen y cuando falla exportar o abrir una imagen o un video.
- **Diálogos globales:** los que se abren desde un botón y un atajo (exportar y la lista de atajos) viven en `app/uiStore.ts`.

## Video

Un video se abre como **fondo del documento**, igual que una foto: se dibuja, se escribe y se ponen fondos encima, y esos cambios se ven durante todo el video.

- **Abrirlo** (`features/home/utils/openVideoFile.ts`): el archivo se lee con un `<video>` que no está en la página, desde una URL de objeto. Así no se carga entero en memoria. Queda en pausa en su primer fotograma.
- **Límites**, comprobados al abrir (con un aviso que dice el motivo):
  - una **duración máxima** que depende del equipo (`features/home/constants/videoLimits.ts`), y que la pantalla de inicio dice debajo de «Agregar video»: primero el límite de ese equipo («En este equipo, videos de hasta 20 minutos.») y después el de cada tipo de equipo:
    - **20 minutos** en un ordenador y **10** en un móvil o una tableta (`(pointer: coarse)`), si el navegador deja escribir el video exportado en el disco (ver «Dónde se escribe», más abajo). En el móvil, exportar tarda más o menos lo que dura el video, calienta el teléfono y gasta batería, y si la pantalla se bloquea la exportación se para;
    - **2 minutos** si no deja: el video exportado se arma entero en memoria, unos 47 MB por minuto en Full HD, y con más un teléfono se queda sin memoria;
  - el documento mide lo que el video, hasta **1920 px** de lado mayor (Full HD) y con los lados pares, que es lo que admite el códec H.264. Ese es también el tamaño al exportar;
  - el navegador tiene que tener **WebCodecs** (Edge, Chrome, Safari 16.4 o posterior y Firefox de escritorio): sin él no se podría exportar, y es mejor saberlo antes de editar.
- **En el store** va en `photo.video` (el elemento, el archivo, su URL y la duración), fuera del historial como la foto. Al empezar otro documento se suelta: deja de reproducirse y se libera la URL (`editor/store/videoLifecycle.ts`). Al volver al inicio se pausa.
- **En el lienzo**, la capa de fondo es una imagen de Konva cuyo origen es el `<video>`: pinta su fotograma actual. La capa de color, el resaltador y el desenfoque lo tratan como a una foto.
- **Seguir los fotogramas** (`editor/stage/videoFrames.ts`): la capa de fondo se repinta con `requestVideoFrameCallback`, que avisa una vez por fotograma del video (no por cada frame de la pantalla) y nada en pausa. Donde no existe se usa `requestAnimationFrame` mientras se reproduce.
- **Barra de reproducción** (`features/video`), encima de las herramientas y solo con un video abierto: reproducir o pausar (también con **K**; Espacio ya sirve para desplazar la vista), el tiempo, la barra de tiempo y silenciar.
  - Su estado se lee del propio `<video>` (`useVideoPlayback`, con `useSyncExternalStore`): no hay un store con una copia que pueda quedarse atrás.
  - La barra de tiempo es un slider de Radix, así que funciona con el dedo, el ratón y el teclado. Al arrastrarla se pide un salto cada vez, y solo el último destino (`createSeeker`): cada salto tarda en decodificarse.
- **Desenfoque sobre un video:** el fondo cambia en cada fotograma, así que su copia desenfocada se rehace en cada uno (solo si hay trazos de desenfoque, y solo mientras se reproduce). Empezar un trazo de desenfoque **pausa** el video: el trazo en curso muestra una copia de un instante.
- **Exportar** (menú ⋮ → "Exportar", o Ctrl/⌘ + S) guarda el video en **MP4**, del tamaño del documento, con el dibujo encima durante todo el video y con su sonido.
  - **Cómo** (`features/export/utils/exportVideo.ts` y `encodeVideo.ts`): con [mediabunny](https://mediabunny.dev), que lee el archivo original, decodifica y vuelve a codificar con **WebCodecs** (el codificador del propio navegador, normalmente por hardware) y escribe el MP4. Va tan rápido como el equipo pueda, no a la velocidad del video, y pasa por todos los fotogramas con sus tiempos originales (salvo si se eligen menos fps, ver abajo).
  - **Dónde se escribe** (`videoExportFile.ts`): en un archivo del disco, no en memoria, para que un video largo no deje al teléfono sin memoria. Va en la carpeta de trabajo de la app (`lib/scratchDirectory.ts` y `lib/scratchFiles.ts`), dentro del _Origin Private File System_ (OPFS): un espacio de archivos que el navegador da a cada web, que el usuario no ve y que no pide permiso. Lo que se entrega es ese archivo, que se lee del disco al descargarlo o compartirlo.
    - Va **sin Fast Start** (los datos del video al final del archivo): con Fast Start habría que reservar sitio al principio calculando cuántos fotogramas tendrá, y en un video de ritmo variable el cálculo puede quedarse corto y hacer fallar la exportación al final. Los reproductores lo abren igual.
    - **Se borra** al empezar la siguiente exportación, y enseguida si se cancela o falla. No se borra al entregarlo: la descarga, o la app con la que se compartió, aún pueden estar leyéndolo. Si la pestaña se cierra antes, se borra la próxima vez que se abra la app (`removeLeftoverScratchFiles`, en `App.tsx`, cuando el navegador está libre), o al exportar en otra pestaña.
    - **Varias pestañas:** cada una reserva sus archivos con un candado del navegador (Web Locks) mientras los usa, y al limpiar solo se borran los que no tienen candado. El navegador suelta los de una pestaña al cerrarla.
    - **Espacio libre:** antes de empezar se mira si cabe (`navigator.storage.estimate` y `estimateVideoBytes`: lo que da mediabunny en H.264 más el sonido, con un 50 % de margen). Si no cabe, no se empieza y se avisa: «No hay espacio libre para exportar este video».
    - Si el navegador no deja escribir ahí (no tiene OPFS o lo niega, p. ej. en navegación privada), el MP4 se arma **en memoria**, como antes.
  - **Fotogramas por segundo:** al abrir el diálogo se leen los fps del original (`readFrameRate`, la media de sus primeros 256 fotogramas, sin decodificarlos; 29,97 y 59,94 se muestran como 30 y 60). Si va a más de 30, se elige entre **30 fps** y los del original, como mucho **60** (`videoFrameRates`; un original de 40 ofrece «30 fps | 40 fps»); viene marcada la opción alta y al volver a abrir el diálogo vuelve a ella. Ninguna opción pasa de los fps del original: subirlos no hace el video más fluido, repite fotogramas y, si no encajan (de 40 a 60), da tirones. Con 30 o menos no hay nada que elegir y la descripción dice los fps.
    - La opción del original deja sus fotogramas tal cual (también si su ritmo es variable); una opción por debajo se la pide a mediabunny (`frameRate` de `Conversion`), que deja un fotograma por cada hueco de ese ritmo **antes** de componerlo: a 30, la mitad de fotogramas que componer.
    - Mientras se leen, o si no se pueden leer, no se muestra nada que elegir y el video sale con los fotogramas del original, como antes.
  - **Cada fotograma** se compone como una imagen exportada (`documentCompositor.ts`): lo fijo (trazos, textos, imágenes, capa de color) se pinta una sola vez, y por fotograma solo se repite lo que depende del fondo (la capa de color encima, su desenfoque y el resaltador multiplicado). Si hay GIFs, también los textos e imágenes, con el fotograma de ese momento (ver [GIFs animados](#gifs-animados)).
  - **Sonido:** se copia tal cual cuando el MP4 admite su códec (AAC, el de casi todos los teléfonos); si no se pudiera conservar, el video sale sin sonido y se avisa.
  - **Giro:** los videos de teléfono suelen guardarse tumbados, con una nota de "girar 90°". Se ven y se exportan derechos, y el MP4 no lleva esa nota.
  - **El diálogo** se queda abierto con el avance y un botón para **cancelar**; mientras tanto no se cierra con Escape ni tocando fuera, la pantalla no se apaga (`navigator.wakeLock`) y los atajos de teclado no actúan.
  - **En el móvil** se abre la hoja de "Compartir", que exige un toque reciente. Si la exportación tardó más, el diálogo muestra "El video está listo" y un botón **Compartir o guardar**. Si era un lienzo con GIFs, ahí ya no aparece «Imagen | Video»: cambiar a imagen perdería el video exportado.
  - **Medido** en Edge (escritorio), un Full HD de 10 s: 2,7 s en exportarse; con un trazo de desenfoque, 3,7 s. Reproducir con desenfoque no produce tareas largas (más de 50 ms).
  - **Peso:** mediabunny va en su propio archivo de JavaScript (~111 kB con gzip), que solo se descarga al abrir el diálogo de exportar un video (para leer sus fps) o al exportar. El diálogo de exportar un video (~2 kB) también va aparte.

## Fondo (color, degradado y manchas)

- La **capa de color** (`backdrop` en el store) es parte del documento y del historial: se puede deshacer. Sin foto ni video es el fondo del lienzo; con uno de ellos va **encima como un filtro**, con opacidad y modo de fusión, sin reemplazarlo.
- Los degradados (lineal, radial y cónico) usan la **geometría de CSS** (`editor/engine/fill/`): el mismo ángulo y centro se ven igual que en `linear-gradient`, `radial-gradient` y `conic-gradient`. `paintFill` los pinta a cualquier resolución (lienzo, exportación, vistas previas).
- El editor (botón **Fondo** de la cabecera) aplica los cambios en vivo: paradas que se arrastran o se mueven con el teclado (la papelera de su derecha, parte de `GradientStopsBar`, quita la elegida, como Supr), dial de ángulo, centro arrastrable y presets. Los presets van encima de la vista previa, en una sola fila que se desplaza en horizontal (`GradientPresets` con `isScrollable`: se ven cinco y media, para que se note que hay más). La vista previa (del degradado y de las manchas) va sola en su fila, con las proporciones del documento: en horizontal ocupa todo el ancho, en cuadrado mide 240 px y en vertical, 300 px de alto. El dial del ángulo (lineal y cónico) va solo en su fila, debajo de la barra de paradas. En el radial, «Óvalo | Círculo» va en fila justo debajo de la vista previa; en Manchas, ahí mismo van «Movimiento: Estático | Animado» y, a su lado, «Mezclar». En esa fila, en las cuatro formas, **«Restablecer»** (↺, `components/ui/ResetButton`) vuelve la forma a como empieza. En Lineal, Radial y Cónico se queda el preset elegido, pero con sus colores, paradas y ángulo de siempre y el centro en medio (el degradado guarda de qué preset salió en `presetId`, así que vale aunque se cierre el panel o se deshaga); sin preset elegido, el primero de esa forma (`DEFAULT_GRADIENTS` en `editor/engine/fill/presets.ts`). En el radial vuelve a óvalo y en el cónico, sin repeticiones, espejo ni bordes duros. En Manchas, `DEFAULT_MESH` con la velocidad y el recorrido de todas al 50 %, sin dejar de animarse si se animaban). Antes pregunta en un diálogo («¿Restablecer el degradado?» o «¿Restablecer las manchas?»): se puede deshacer, así que el botón no va en rojo. También deja la capa opaca (100 %) y en modo de fusión «Normal», en el mismo paso del historial (`DEFAULT_LAYER` en `BackdropPanel`). Mientras todo esté ya como empieza (sin cambios, o recién restablecido), el botón está desactivado: el degradado se compara con `isSameGradient` (`editor/engine/fill/compare.ts`, que da por iguales «Óvalo» y no haberlo elegido) y las manchas, con `isDeepEqual` (`lib/isDeepEqual.ts`).
- El radial puede ser **óvalo o círculo** (`radialShape`; sin ella, óvalo). Los dos llegan a la esquina más lejana del centro (`farthest-corner`), así que cubren todo el documento: el óvalo tiene sus proporciones y el círculo, como radio, la distancia a esa esquina (`radialGradientEllipse`, también para el radial del texto, que siempre es un círculo). Elegir un preset no cambia la forma.
- El cónico tiene opciones propias debajo del editor de la parada. **Repeticiones** (`repetitions`, de 1 a 12) repite los colores en la vuelta. No se usa `repeating-conic-gradient`, que el canvas no tiene: `conicStops` genera las paradas de todas las copias, y las usan tanto `paintFill` como `gradientToCss`, así que el lienzo y la vista previa coinciden. Por eso la vuelta del cónico siempre empieza y acaba con paradas en 0 y 1.
- **Bordes duros** (`hasHardEdges`) pinta cada color sin mezclarse, como un gráfico de tarta: cada uno ocupa la parte de la vuelta más cercana a su parada, con el corte a mitad de camino entre dos paradas (donde el degradado suave está a partes iguales). Así no desaparece ningún color, tampoco con paradas en 0 y en 1. El corte seco son dos paradas en la misma posición, que CSS y el canvas pintan igual. La barra de paradas del panel sigue mostrando el degradado suave.
- **Espejo** (`isMirrored`) pone los colores en media vuelta y al revés en la otra media: la vuelta acaba en el primer color, así que no queda el corte donde el último color se encuentra con el primero. Se aplica antes de repetir (cada copia va y vuelve) y funciona con los bordes duros.
- Presets del cónico (`GRADIENT_PRESETS`): Arcoíris, Dúo, **Rayos** (bordes duros y 12 repeticiones), **Metal**, **Holográfico** (2 repeticiones sin corte, porque empieza y acaba con el mismo color), **Remolino** (4 repeticiones con corte) y **Tarta** (cuatro cuartos con bordes duros). Un preset trae sus propias repeticiones, bordes y espejo: elegirlo cambia los que hubiera.
- **Manchas** (la cuarta forma del degradado; en el selector de forma va aparte, a la derecha de «Lineal | Radial | Cónico», y tiene su propia capa, opacidad y modo de fusión: Lineal, Radial y Cónico comparten una, Color y Filtros tienen la suya, y al pasar de unos a otros cada uno recupera la suya, `savedLayer` en `BackdropPanel`; con el foco en el select «Modo de fusión», el panel se aparta como al arrastrar la opacidad y solo queda el select, para elegir el modo viendo el lienzo entero; en escritorio, al elegirlo el select pierde el foco y el panel vuelve; en el móvil, vuelve al tocar fuera): un color base y de 1 a 7 manchas de color que se funden entre sí (`fill.kind === "mesh"`, `editor/engine/fill/mesh.ts`).
  - **Cómo se pintan:** cada mancha es un degradado radial de su color cuya opacidad cae como `intensidad · 2^−(d/tamaño)^p`. Pintar un color con opacidad w encima es mezclarlo con lo de debajo en proporción w, así que las manchas se funden sin calcular píxel a píxel. El **tamaño** es donde la mancha queda a la mitad, medido sobre el lado mayor (siempre son círculos). El **difuminado** cambia `p` sin cambiar el tamaño: 10 con 0 % (borde definido), 2 con 70 % (la campana de Gauss del ejemplo del que salen, el valor de los presets) y 1,5 con 100 %.
  - **Lienzo y vista previa iguales:** `blobProfile` convierte la caída en 32 paradas, y las usan tanto `paintMesh` (canvas) como `meshToCss` (la vista previa y los presets, con una elipse en porcentajes que en la caja del documento es un círculo).
  - **Rapidez:** las manchas se pintan con 512 px de lado mayor y se amplían (son suaves). Con el canvas en la CPU, 7 manchas a 1080 × 1920 tardan unos 10 ms en vez de 100.
  - **Grano** (`grain.ts`): una tesela de ruido con semilla fija, a escala del documento, igual en el lienzo y al exportar. Se pinta en `source-atop` (no ensucia una base transparente) y sin suavizar (suavizada tardaba el triple en la CPU). La vista previa del panel no lo muestra: se ve en el lienzo.
  - **Editor:** la vista previa con un punto por mancha (arrastrar un punto lo mueve; apretar en un hueco lleva ahí la elegida; flechas con foco), la fila de colores (la base y cada mancha; «+» añade una copia de la elegida en el hueco más libre y la papelera la quita; las manchas se ordenan arrastrándolas, ver abajo), color, tamaño e intensidad de la elegida, difuminado y grano de todas, «Mezclar» (debajo de la vista previa, junto a «Movimiento»; sitios al azar, repartidos) y presets (arriba, en una fila como los de los degradados; `features/backdrop/constants/meshPresets.ts`; «Bosque» es el ejemplo).
  - **Orden:** las manchas se pintan en el orden de la fila, así que la de más a la derecha queda encima (y una nueva, al final, encima de todas). Una muestra se arrastra a otro sitio de la fila con dnd kit (`@dnd-kit/react`, `useSortable`; en el móvil, tras mantenerla pulsada 250 ms, para que el panel se siga desplazando con el dedo) y con el teclado con Ctrl (⌘ en Mac) + ← / →. El color base no se mueve. Cada cambio de orden es un paso del historial (`moveBlob`). Debajo de la fila, una línea lo explica (con una sola mancha no aparece) y es la descripción accesible de cada muestra. Sin el sensor de teclado de dnd kit (Intro y Espacio abren el color) ni su plugin de accesibilidad (`@dnd-kit/dom`: ponía el rol «draggable» y avisos en inglés). La muestra solo se mueve en horizontal: no sale de su fila (`RestrictToElement` de `@dnd-kit/dom/modifiers`, y la fila mide lo mismo de alto que una muestra), y sin el plugin que desplaza el panel al llevar el puntero a su borde (`AutoScroller`), que la llevaba arriba o abajo con él.
  - **Animadas** («Movimiento: Estático | Animado», debajo de la vista previa): cada mancha da vueltas alrededor del punto donde se deja (`meshAtTime`, `editor/engine/fill/meshMotion.ts`): en x con un seno y en y con un coseno al 0,8 de su velocidad, así que el camino no se repite. Su desfase sale de su id: quitar una no mueve las demás. «Velocidad» y «Recorrido» de la elegida se multiplican por los de todas; con todas al 50 %, se mueven como en el ejemplo `gradiente-animado.html`.
    - **Con WebGL** (`meshWebGl.ts`): un shader calcula cada píxel con la misma caída y la misma mezcla que el pintor 2D (alfa premultiplicado: la base puede ser transparente), a 512 px de lado mayor, y `paintMesh` lo amplía y pone el grano encima. El shader se compila una vez; las manchas van en uniforms. Medido contra el pintor 2D en el mismo instante: 0,3 niveles de 255 de diferencia media. Sin WebGL, o si se pierde el contexto, se pinta en 2D.
    - **En el lienzo** (`useAnimatedBackdrop`): se repinta con el reloj de los GIFs, a 30 fotogramas por segundo como mucho, y se para con sus pausas. Excepción: con el panel Fondo mostrando manchas animadas, las capas abiertas no pausan nada (`keepAnimationsRunning`), para ver el efecto de cada ajuste. Con un video de fondo, siguen el tiempo del video.
    - **Al exportar:** un lienzo o una foto con manchas animadas deja elegir imagen (el fotograma que se ve) o video de 15 s a 30 o 60 fps (`selectHasAnimation`); el compositor repinta la capa en cada fotograma.

## Filtros de foto (panel Fondo)

- **Qué son:** siete filtros para una foto (no para un lienzo en blanco ni un video): **Dibujo**, **Lápiz**, **Retro**, **Tele**, **Vidriera de colores**, **Ojo de pez** y **Mojado**. Tele, Vidriera y Mojado se animan. Salen del ejemplo «Filtros WebGL», sin su botón «Subir otra imagen».
- **Dónde:** con una foto, el panel **Fondo** tiene una cuarta pestaña, **Filtros**. Es otra capa sobre la foto (`fill.kind === "filter"`), así que excluye el color, el degradado y las manchas, y le valen la **opacidad** y el **modo de fusión** de «Sobre la foto». Es parte del documento y del historial.
- **El panel** (`features/filters`):
  - una rejilla de tarjetas, cada una con la foto filtrada en pequeño (sobre una copia de 240 px; los animados, en el segundo 2,3). Es un grupo de radio: las flechas pasan de uno a otro;
  - **Comparar**, **Pausar / Reanudar** (solo los animados) y **Restablecer** (pregunta antes, con «¿Restablecer el filtro?», como en los degradados; vuelve los ajustes de partida y también el modo de fusión a «Normal», en un solo paso del historial; desactivado si ya están así), y un icono de información que explica que un filtro animado en pausa se descarga solo como imagen, en el punto pausado (`InfoTooltip`, de `components/ui/Tooltip`: con ratón se abre al pasar por encima y, a diferencia de `Tooltip`, también al tocarlo);
  - qué hace el filtro elegido (con los atajos, si hay teclado) y, debajo, sus ajustes (sliders y casillas, de la tabla `PHOTO_FILTERS`; con los de partida, cada filtro se ve como en el ejemplo);
  - cada filtro recuerda sus ajustes mientras el panel está abierto. La primera vez se aplica Dibujo.
- **Cómo se pinta** (`editor/engine/filters/`): un solo programa WebGL 1 con una rama por filtro (`shader.ts`); los ajustes van en uniforms (`shaderParams.ts`). Dos contextos: uno para el lienzo y la exportación, y otro para las miniaturas, así no se turnan la textura de la foto. Si se pierde el contexto, se crea otro. Sin WebGL, la pestaña lo explica y la capa deja la foto tal cual.
  - **En el lienzo** se filtra la copia de la foto del tamaño del documento; **al exportar**, la foto original a la resolución de salida (como mucho, el lado máximo de la GPU, hasta 4096 px).
  - **Los animados** siguen el reloj de las animaciones, como las manchas (también con el panel abierto). **Pausar** queda en el documento (`pausedAt`): se ve y se exporta ese fotograma, como imagen.
- **Comparar:** a la izquierda de una línea, la foto sin el filtro; a la derecha, el filtro, con las etiquetas «Original» y su nombre.
  - El lienzo recorta la capa del filtro con un `Group` de Konva (`useComparisonClip`, fuera de React): mover la línea no vuelve a pintar el filtro. Dónde está la línea va en `editor/stage/comparisonStore.ts`, como la vista: no es parte del documento ni se exporta.
  - La línea es un slider de Radix del tamaño de la foto: se arrastra desde cualquier punto de ella y se mueve con las flechas (con Mayús, de 10 en 10 %). Mientras se compara no se dibuja sobre la foto.
  - La pinta el panel con `StageOverlayPortal` (`editor/stage`), un portal al área del lienzo, debajo de las barras: tocarla no cierra la hoja del móvil (es del árbol del panel) ni dibuja (no está dentro del lienzo).
  - En el móvil, mientras se compara, la hoja se aparta como al arrastrar la Opacidad y solo queda el botón Comparar.
  - Termina al salir de la pestaña, al cerrar el panel o con Restablecer.
- **Atajos** (con la pestaña a la vista): **1** a **7** eligen filtro, **← →** los recorren, **C** compara y **P** pausa. No actúan mientras se escribe ni, las flechas, con el foco en un control que ya las usa. Con teclado y ratón, las tarjetas llevan su número y el panel, una línea con los atajos.

## Textos

- **Fuentes propias** con [@fontsource](https://fontsource.org) (WOFF2), registradas en `editor/elements/fonts.ts`. Cada una se carga **bajo demanda** (import dinámico de su CSS) cuando un texto la usa o al abrir el selector, y solo se descarga el subconjunto latino: no hay peticiones a Google Fonts. Konva espera a que la fuente esté lista (`fontLoader.ts`) antes de medir el texto.
- **La barra del modo Texto** (`TextToolbar`: fuente y estilo, grosor, alineación y color) solo sale con un **texto seleccionado**, como el slider de tamaño. Sin él (nada seleccionado, o una imagen, un GIF o un sticker), la barra inferior queda vacía y el menú de la vista baja con ella.
- **Al cambiar de barra** (Dibujar ↔ Texto, o al seleccionar o quitar un texto), solo cambia la cápsula: pasa del ancho y el alto de una barra a los de la otra, con lo de la nueva ya dentro, a su tamaño y sin fundido (lo de la que se va no se ve); si antes o después no hay barra, sube y aparece o baja y se desvanece (`app/FooterToolbar.tsx`). Son View Transitions del navegador con `<ViewTransition>` de React. Las dos barras comparten nombre (`footer-toolbar`), así que son una sola cápsula. Mientras dura, la cápsula la dibuja el grupo de la transición y la barra se captura sin ella (`:active-view-transition`): así no se estira. React solo anima los cambios que llegan en una transición, y el store cambia la barra en un render normal, así que la barra se lee con `useDeferredValue`. React oculta la captura de toda la página y deja pasar los toques mientras dura (unos 250 ms). Sin View Transitions en el navegador, o con «reducir movimiento», cambia de golpe. Mientras se escribe un texto, «Dibujar» cambia de modo ya al apretar (`ModeSwitcher`, con `onItemPointerDown` de `Segmented`): al apretar, el editor termina y un texto nuevo vacío desaparece; si el modo esperase al clic, hasta soltar no habría barra, y la barra saldría y volvería a entrar en vez de cambiar de ancho. Si el texto desaparece (ese texto vacío, o uno que se borra), `TextToolbar` sigue mostrando el último hasta que se cambia de barra: vacía, la cápsula partiría de unos pocos píxeles y parecería un zoom. Los cambios dentro de una barra (negrita, color…) no se animan (`update="none"`).
- **Grosor y alineación**: son botones de la barra del modo Texto, sin menú (como en los editores de Telegram o Instagram): cada clic cambia el estilo del texto seleccionado y el icono muestra el actual. El grosor es una «B» (de lucide) que alterna entre «Normal», con el trazo fino, y «Negrita», con el trazo grueso (también con Ctrl/⌘ + B), y la alineación recorre centrado, izquierda y derecha. Un texto nuevo es «Normal» y centrado. La alineación solo se nota con varias líneas o con un ancho fijado con las asas: un texto de una línea y ancho automático ocupa justo su contenido. En pantallas de menos de 26,5 rem de ancho, el botón de fuente se resume en «Aa» para que la barra quepa en una fila (`NARROW_TOOLBAR_QUERY`).
- **Cambiar la fuente, el grosor, el tamaño de letra o el margen de la caja de fondo** (la lista de fuentes, el botón «Grosor» o Ctrl/⌘ + B, el slider de tamaño, y el slider «Margen» o el interruptor «Caja de fondo» del panel) no mueve el **centro** del texto: la caja crece o encoge hacia los dos lados en vez de solo hacia la derecha y hacia abajo, también girada o escalada. `editTextStyle` (`editor/stage`) mide la caja antes y después con los mismos nodos de Konva que dibujan el texto (`measureTextBox`), mueve la esquina con `editedTextPosition` y lo guarda en el mismo cambio que el estilo (deshacer lo devuelve todo de una vez; los pasos del slider siguen siendo uno solo). Si la fuente nueva aún no está cargada, espera a que lo esté antes de medir. Medir necesita Konva, que no va en el inicio, y los atajos de teclado sí viven en el inicio: por eso `editTextStyle` no lo importa, sino que el editor le da la medición al cargarse (`setTextBoxMeasurer`, en `EditorShell`). Con la caja de fondo quitada, el margen es el del texto suelto, por eso activarla o quitarla también cambia la caja. El color y las esquinas no cambian su tamaño. El **interlineado** sí lo cambia y no conserva el centro: se dejó como está a propósito.
- **Estilos**: interlineado, degradado, contorno, sombra y caja de fondo, todos en un solo panel («Fuente y estilo») junto con la lista de fuentes (`FontPicker`: dos filas que se desplazan en horizontal, llenas por columnas; al abrirla, la fuente elegida queda en el centro; las flechas van arriba, abajo y a los lados como se ve, no en el orden de la lista: `utils/fontGrid.ts`). Un texto nuevo es negro sobre una caja blanca semitransparente, que se lee sobre cualquier foto. Mientras se escribe, una capa oscurece el lienzo (clara si el texto, sin caja, solo se lee sobre claro). Al volver a editar un texto, el editor sale de donde está en el lienzo (con su tamaño y su giro) y, al terminar, vuelve a él; un texto nuevo aparece directamente en el editor. Las medidas se guardan en proporción al tamaño de letra, así que se mantienen al escalar el texto.
- **Caja de fondo por líneas** (`lib/textLineBackground`, como en Instagram o Telegram): cada línea tiene un fondo de su ancho y todos forman una sola figura. Las esquinas que sobresalen se redondean hacia fuera y, donde una línea más estrecha se junta con una más ancha, una curva hacia dentro las une. Al ser una sola figura, con un color semitransparente no se oscurece donde se juntan las líneas. Es el dibujo (`sceneFunc`) del `Tag` de Konva (`drawTextLineBackground`): lee las líneas que repartió el `Text` del mismo `Label` (`textArr`) y se calcula al dibujar, así que el lienzo, la exportación, la vista previa y el editor mientras se escribe (todos con `textNodeConfig`) la muestran igual. El radio de cada curva es como mucho la mitad de cada lado que toca, para que no se pisen. Dos líneas vecinas con un escalón pequeño (menos que el radio de las esquinas, y como poco el 15 % del tamaño de letra) se igualan al ancho de la más ancha, porque si no las curvas parecerían una muesca. Una línea vacía (o muy corta) mide como poco medio tamaño de letra más el margen: la figura no se corta. La geometría (`lineBackgroundOutline`) no depende de Konva ni del editor y tiene tests unitarios. La carpeta solo depende de Konva, así que se puede llevar a otro proyecto.
- **Fondo líquido** (efecto _gooey_): con el botón de las dos gotas de la barra que flota debajo del texto seleccionado (`GooeyToggle`, en `ElementActions`; `aria-pressed`, `TextBackground.isGooey`), la caja de fondo de un texto se funde con la de otro texto que también lo tenga al acercarse: entre las dos aparece un puente que crece al juntarlas y se estira y se rompe al separarlas, en directo mientras se arrastran, giran, escalan o pellizcan. Activarlo en un texto sin caja también activa la caja (un paso del historial, sin mover el texto); quitarlo deja la caja. Al activarlo, si ningún otro texto lo tiene, un aviso explica que el efecto se ve al acercar el texto a otro que también lo tenga (`GOOEY_ENABLED_MESSAGE`). Un **texto nuevo lo hereda** si el elemento de más arriba es un texto con el efecto (con una imagen encima, no lo hereda). Sale del documento, sin guardar nada aparte (`addText`).
  - **Qué se funde** (`editor/elements/gooeyGroups.ts`): **todos** los textos con el efecto, aunque entre ellos haya imágenes, stickers o textos sin él (en grupos de 16 como mucho, por orden de capas). Cada caja se pinta **a la altura de su texto** en el orden de capas, justo debajo de sus letras: lo que hay entre dos textos queda encima de la caja de abajo y debajo de la de arriba. Cada texto pinta su parte de la figura, los píxeles cuya caja más cercana es la suya (su caja y la mitad de cada puente), así que el puente se parte por la mitad entre las dos alturas. Como sin el efecto, la caja de un texto de más arriba tapa las letras de uno de más abajo si se pisan.
  - **Cómo se pinta** (`editor/engine/gooey`): un shader WebGL 2 calcula para cada píxel la distancia al contorno **exacto** de cada caja (lados y arcos de sus esquinas) y las une con un _smooth min_ de alcance limitado: solo cambia algo donde dos cajas distintas están cerca, así que un texto lejos de los demás se ve igual que sin el efecto (con sus curvas entre líneas). El alcance es el tamaño de letra con que se ve el texto (`GOOEY_REACH_RATIO`; entre dos tamaños, el menor) y los colores se mezclan en degradado en el puente. Solo pinta un píxel si su caja más cercana es la del texto que se pinta (`owner`); si dos cajas están casi a la misma distancia, lo pintan las dos (`TIE`), para que el redondeo no deje agujeros. Todo va en píxeles del canvas: nítido a cualquier zoom y al exportar.
  - **En Konva** (`editor/elements/gooeyShape.ts`): cada texto del grupo es una `Shape` puesta justo antes de su `Label`, que no pinta su caja (`isBackgroundShared`). La primera que se dibuja calcula la escena del grupo (se guarda mientras no cambien el canvas, la vista ni sus textos) y el pintor pinta de una vez la parte de cada caja en el canvas de WebGL, una al lado de otra (`gooeyAtlas.ts`); cada texto copia la suya. Lee los nodos de sus textos al dibujar, así que sigue al arrastre sin pasar por el store. El lienzo y la exportación (imagen y video) usan la misma forma. Sin WebGL 2, las cajas se pintan como siempre, sin fundirse, y el botón se ve desactivado (`aria-disabled`, no `disabled`, para que reciba el clic): al pulsarlo, un aviso dice que el efecto no funciona en ese navegador (`canPaintGooey`, que crea el mismo pintor que se usará al pintar).
  - **Rendimiento:** lo que no depende del píxel (dirección de los lados, centro de los arcos) se calcula en la CPU una vez por dibujo; la distancia al rectángulo de cada caja descarta los píxeles lejanos y las cajas que no influyen; un píxel que no es del texto que se pinta se descarta con dos distancias como mucho; si la escena no cambió, se vuelve a copiar lo pintado. En una GPU integrada, al arrastrar, 4 textos de 3 líneas que llenan el documento tardan unos 1,6 ms por fotograma (1,0 sin el efecto), y 16 textos de 4 líneas amontonados, unos 12 ms (1,7 sin el efecto): amontonados, los rectángulos de sus partes se pisan y muchos píxeles se miran una vez por texto.
- **Agregar un texto**: se pulsa **Texto** en el selector de modo de la cabecera (`ModeSwitcher`): desde Dibujar pasa a modo Texto y abre el editor de un texto nuevo; ya en modo Texto, agrega otro. Mientras se escribe, pulsarlo no agrega otro (se mira al apretar, porque el editor termina antes del clic). Si no se escribe nada, tocar fuera o Escape lo quita sin rastro, y se sigue en modo Texto.
- **Al terminar de escribir se sigue en modo Texto**: tocar fuera confirma el texto, que queda seleccionado, listo para moverlo o cambiarle el estilo. Si se dejó vacío y desaparece, se sigue en Texto sin selección (`TextEditor`).
- **Sin nada seleccionado, el modo Texto vuelve a Dibujar**: al quitar la selección (tocar el fondo o Esc) o cuando el elemento seleccionado desaparece (eliminarlo, deshacerlo, borrar el dibujo o todo), salvo el texto vacío de arriba. Así se puede dibujar enseguida, sin pulsar «Dibujar». La regla está en el store (`modeForSelection`). El toque sobre el fondo que quita la selección no dibuja: en ese mismo toque React vuelve a poner los listeners del lienzo ya en Dibujar, así que `EditorStage` lo marca (`deselectingEvents`) y `useStageInput` no empieza un trazo con él. Para mover un texto después de quitarle la selección, primero se toca (lo selecciona en modo Texto); arrastrarlo sin seleccionar dibuja.
- **Escribir un texto** (`TextEditorOverlay`, `editor/elements/textEditorBox.ts`): mientras se edita, el texto del lienzo y su marco se ocultan y el editor no se pone encima: sale **horizontal, centrado en la zona libre del lienzo y un poco por encima del centro** (a un 40 % del alto libre), aunque el texto esté girado o lejos; así se lee, también con el teclado del móvil abierto. Se abre al tamaño de un texto nuevo, aunque el texto sea más grande o más pequeño o esté escalado (`textEditingScale`), y solo se encoge si es más ancho que la zona libre. Al terminar, el texto vuelve a su sitio, con su giro y su tamaño, y su **centro** sigue donde estaba aunque ahora sea más largo o más corto (`editedTextPosition` mueve la esquina lo justo, en el mismo cambio que el texto: deshacer lo devuelve todo de una vez). Un texto **recién escrito** es la excepción: se queda donde estaba el editor (`newTextPosition`, que se guarda en el mismo cambio que el texto, sin añadir un paso al historial) y no donde se creó, para que no salte al terminar.
- **Lo que se ve mientras se escribe es el texto dibujado por Konva** (`useTextEditorPaint`, en `editor/stage/textEditor`): debajo del `textarea` hay un lienzo pequeño de Konva con los mismos nodos que el lienzo, la exportación y la vista previa (`createTextLabel`), así que el degradado, el contorno (con sus esquinas redondeadas), la sombra, la caja y las letras de fuentes como Kablammo se ven como al terminar. Antes se imitaban con CSS, y con degradado no había contorno ni sombra: el navegador los pintaba encima del relleno. El `textarea` tiene las letras transparentes y pone el cursor, la selección y el borde; tiene la misma fuente y las mismas medidas, así que el cursor cae sobre las letras del dibujo. El dibujo sobresale de la caja lo que se salen el contorno, la sombra y las letras (`editorPaintMargin`), tiene tantos píxeles como se ven en pantalla, también en la transición desde el lienzo y hacia él (`editorPaintPixelRatio`, como mucho 16 millones), y se desplaza con el texto si este no cabe a lo alto. Lo que se anima al entrar y al salir es el editor entero (el `textarea` con su dibujo). Konva no puede crear un lienzo en jsdom: en los tests unitarios, `useTextEditorPaint` se sustituye y el dibujo se comprueba en el e2e.
- **La barra mientras se escribe** (`TextEditingControls`, en `editor/stage/textEditor`): el estilo de la barra del modo Texto (fuente y estilo, grosor, alineación y color, con su panel o su selector) y el slider de tamaño se usan **sin terminar de editar**. Sus botones no le quitan el foco al editor, así que se sigue escribiendo; el slider y los paneles sí se lo llevan (al cerrar un panel vuelve al editor; después del slider, se toca el texto para seguir). Termina tocar fuera (también con el foco en un control), llevar el foco a otra parte o Escape desde un control. «Más opciones» también la termina, y pulsar **Texto** en el selector de modo la termina sin agregar otro texto. Mientras se escribe, Supr y Ctrl/⌘ + D no borran ni copian el texto, aunque el foco esté en un control. Los controles marcan sus eventos desde React, así que cuenta también lo que abren en un portal (el panel, el selector de color). Cambiar el tamaño o la fuente a medias no mueve el centro del texto al terminar: `editTextStyle` lo conserva, y el editor lo calcula con la esquina y el tamaño de cuando se abrió. Si se cambia el tamaño con el slider, el editor crece o encoge con él: su escala sale del tamaño de letra con que se abrió.
- **Ancho máximo** (`editor/elements/textWidth.ts`): un texto de ancho automático crece con lo que se escribe hasta el **90 % del ancho del lienzo** (`maxTextWidth`) y desde ahí se reparte en líneas. No se guarda ningún ancho: el texto sigue con `width: null` y el tope se aplica al dibujarlo (`applyTextMaxWidth`: lienzo, exportación y vista previa, que comparten `createTextLabel`) y en el editor (`white-space: pre-wrap` desde el máximo), así que si se acorta vuelve a encogerse. Una palabra más larga que la línea (sin espacios) se parte por letras, como hace Konva en el lienzo: el editor lo hace también mientras se escribe (`overflow-wrap: break-word` desde el máximo; el `wrap="off"` del textarea lo deja en `normal`), y no solo al salir. Un texto con un ancho fijado con las asas laterales conserva el suyo.
- **Vista previa del texto**: arriba del panel «Fuente y estilo», fija mientras se hace scroll, se ve el texto real (las 3 primeras líneas, encogido si no cabe) con su estilo. Es un lienzo pequeño de Konva que se crea con `createTextLabel` (`editor/elements/textShape.ts`), la misma función que usa la exportación sobre `textNodeConfig`, así que el contorno, la sombra, el degradado y la caja se ven igual que en el lienzo. No representa el documento: el fondo es blanco o, si los colores del texto (relleno o caja, y contorno) se ven mejor sobre gris oscuro, gris oscuro; la sombra no cuenta. Mientras se escribe, muestra lo escrito aunque aún no esté guardado (`textDraftStore`, en `editor/stage/textEditor`: el editor guarda ahí su borrador). Mientras React prepara una View Transition (un frame: entre `startViewTransition` y la actualización del navegador), desactiva sus eventos y descarta las teclas. Pasa justo al apretar «Texto», con la transición de la barra de abajo. Por eso el `textarea` del editor no es controlado (lo escrito lo guarda el navegador) y lo copia al borrador con el evento `input` del navegador, no con `onChange`.
- **Degradado en el texto** (lineal o radial, `editor/elements/textGradient.ts`): se reparte en la caja del texto ya medida, sin el margen interior, y abarca todas las líneas, como `background-clip: text`. El radial es un círculo hasta la esquina más lejana, porque Konva no deforma el degradado en elipse y no tiene cónico para las formas. Se activa en «Fuente y estilo»; con él activado, el botón «Color del texto» de la barra muestra el degradado en su círculo y abre su editor (`TextColorControl`, con el mismo `TextGradientEditor`) en lugar del selector de color. Como en el Fondo, la papelera a la derecha de la barra de paradas quita la elegida.

## GIFs animados

Un GIF se inserta como cualquier imagen (**Más opciones**, en la cabecera a la derecha del selector de modo → «Insertar archivos»; desde el modo Dibujar, la app pasa a modo Texto para poder moverlo) y **se mueve** en el lienzo, la foto o el video. También los WebP y PNG animados.

**Varios a la vez:** el selector deja elegir varios archivos (imágenes, GIFs y stickers mezclados). Se insertan en el orden del selector, en cascada: el primero en el centro de la vista y cada siguiente 24 px de la pantalla más abajo y a la derecha, como al duplicar (`cascadeOffset`, en `editor/stage/viewStore.ts`). Van en un solo paso del historial (`addImages`), así que un «Deshacer» los quita todos, y queda seleccionado el último. Si alguno no se puede abrir, se avisa (cada aviso distinto, una vez) y los demás se insertan igual.

- **Decodificar** (`editor/elements/animatedImage.ts`): con `ImageDecoder` (WebCodecs, del propio navegador; Edge, Chrome y Firefox 133 o posterior). Un canvas solo sabe pintar el primer fotograma de un GIF, así que cada fotograma se decodifica, se pinta en un canvas propio de la imagen, y ese canvas es el que pinta Konva.
- **Memoria:** nunca se abren todos los fotogramas a la vez (un GIF de 480 × 270 con 50 fotogramas serían unos 26 MB). Se guarda el archivo comprimido y un solo canvas; cada fotograma se decodifica al necesitarlo y se suelta enseguida. Dos elementos con el mismo GIF comparten ambos.
- **Si es animada** se mira una vez, al insertarla (`animation` del elemento: `"none"`, `"frames"` para un GIF o `"lottie"` para un sticker). Las animaciones se abren una vez por archivo (`editor/elements/imageAnimations.ts`).
- **El mismo archivo, la misma animación:** al insertar, se calcula una huella del contenido (SHA-256) y, si ese archivo ya estaba, se reutiliza su URL (`features/images/utils/objectUrlFor.ts`). Así 30 copias de un GIF o de un sticker se pintan una sola vez por fotograma. Sin HTTPS no hay `crypto.subtle` y cada inserción lleva su URL.
- **El tiempo** (`editor/stage/animationClock.ts`): con un video de fondo, el del video (los GIFs se paran en pausa y saltan con la barra de tiempo, como saldrán al exportar); si no, el reloj de la página. El fotograma de cada momento sale de su línea de tiempo (`animationTimeline.ts`): los fotogramas de 10 ms o menos duran 100 ms, como en `<img>`. Solo se repinta al cambiar de fotograma, y nada con el editor oculto.
- **Al exportar** (`features/export/utils/renderElements.ts`): la imagen lleva el fotograma que se ve en el lienzo, y el video de un documento de video lleva los GIFs moviéndose, con el fotograma de cada momento del video. Los GIFs se vuelven a abrir aparte (otro decodificador y otro canvas), así la animación de la pantalla no les cambia el fotograma a medias. La escena de Konva de los elementos se crea una vez y, con GIFs, se vuelve a pintar en cada fotograma, en el mismo canvas (a la resolución de salida con `setPixelRatio`).
- **Un lienzo o una foto con GIFs** (o stickers, o manchas animadas) se exportan **como imagen o como video**: el diálogo deja elegir (empieza en video). El video es un **MP4 sin sonido de 15 s** a **30 o 60 fps**, a elegir; viene marcado 60 (`ANIMATION_FRAME_RATES` en `constants/frameRates.ts`; con la misma calidad que a 30, las manchas animadas salen igual de nítidas y el archivo pesa un 20 % más; a 30 se exporta antes: la mitad de fotogramas que componer), del tamaño del documento reducido a Full HD si es mayor (`fitVideoSize` en `lib/videoSize.ts`, el mismo que al abrir un video). Lo compone `exportAnimation` (`exportVideo.ts`) y lo codifica `encodeFrames` (`encodeVideo.ts`) con el `CanvasSource` de mediabunny. Va en el mismo archivo de JavaScript que exportar un video, así que solo se descarga al usarlo. El fondo (la foto) se reduce una vez al tamaño del video; los GIFs se repiten, cada uno a su ritmo, hasta el final. Medido en Edge: 1080 × 1080 con un GIF, unos 5 s (a 30 fps); con manchas animadas a 60 fps, unos 4,5 s.
- **Mientras se exporta un video**, la animación del lienzo se para: no le quita tiempo a la exportación.
- **Con un diálogo, un panel, un menú o un globo abierto, y mientras se escribe un texto**, los GIFs y los stickers se pausan: pintarlos ralentiza la edición. Lo hace `pauseAnimations` (`animationClock.ts`): el reloj de la página se para y, al reanudarlo, cada animación sigue en el fotograma en que se quedó (la imagen exportada con el diálogo abierto lleva el fotograma que se ve). Con un video en marcha, se pausa el video y, al cerrar, vuelve a reproducirse, salvo que el usuario le diera a reproducir mientras tanto. Las capas las cuentan `Dialog`, `ConfirmDialog`, `Panel`, `Menu`, `ChoiceMenu` y `ResponsivePopover` (`components/ui/openOverlays.ts`), y `EditorShell` lo conecta; los tooltips y los avisos no cuentan. El editor de texto (`TextEditor`) pide la pausa mientras está abierto. Las pausas se pueden juntar (p. ej. el panel de estilo abierto mientras se escribe): se reanudan cuando ya nadie las pide.
- **Mientras se aprieta el lienzo** (dibujar, arrastrar o pellizcar un elemento, las asas, desplazar la vista), los GIFs y los stickers se quedan quietos: en el móvil, pintar un sticker pesado trababa el trazo y el arrastre. Lo hace `holdAnimations` (`animationClock.ts`), que `EditorStage` pide mientras haya un dedo, el ratón o un lápiz apretado en el área del lienzo (`lib/whilePressed.ts`, que también usa la barra de acciones para ocultarse). A diferencia de `pauseAnimations`, no para el video: un trazo no debe cortar el sonido. Con un video en marcha, al soltar saltan al fotograma de su tiempo, el que tendrá el MP4; sin video, siguen donde se quedaron.
- **Safari** no tiene `ImageDecoder`: allí el GIF se queda quieto en su primer fotograma, como una imagen normal, y el diálogo de exportar es el de siempre (solo imagen).

## Stickers animados (Lottie)

Un sticker **Lottie** se inserta igual que una imagen: «Insertar archivos» acepta también `.json` y `.tgs` (el formato de Telegram: el mismo JSON comprimido con gzip). Se mueve, se transforma y sigue al video como un GIF, y **también en Safari** (no usa `ImageDecoder`).

**«¿Qué puedo insertar?»**, encima de «Insertar archivos» en el mismo menú (separada por una línea, `hasSeparatorAfter` en `Menu`), abre una ayuda (`features/images/components/InsertHelpDialog/InsertHelpDialog.tsx`; el menú es `InsertMenu`). Explica cada tipo de archivo (imágenes, GIFs, stickers Lottie y de Telegram) y cómo conseguirlos: guardar un GIF desde el navegador, LottieFiles y los emojis animados de Google para `.json`, y los bots de Telegram que convierten stickers a `.tgs`.

- **Biblioteca:** [lottie-web](https://github.com/airbnb/lottie-web) 5.13.0 (MIT), en su versión **`lottie_light_canvas`** (54,5 kB con gzip). Se descarga solo con el primer sticker (`editor/elements/lottieSticker.ts`, cargado bajo demanda).
- **Seguridad:**
  - la versión "light" no ejecuta las expresiones de After Effects (las versiones completas lo hacen con `eval`): un archivo malicioso no puede ejecutar código;
  - al insertarlo, `editor/elements/lottieFile.ts` comprueba que sea un Lottie con medidas razonables (como mucho 4096 px y 120 fps; el archivo hasta 5 MB y, descomprimido, hasta 20 MB, contra las "bombas" gzip);
  - rechaza imágenes que no vayan incrustadas y fuentes con ruta, porque lottie-web las descargaría de la dirección que diga el archivo (añadiendo un `<link>` o un `<style>` a la página).
- **Cómo se pinta:** lottie-web dibuja el fotograma de cada momento (`goToAndStop`, al ritmo del reloj de la animación) en un canvas propio, sin contenedor en el DOM, y ese canvas es el que pinta Konva, como con los GIFs. El fotograma de cada momento sale de `lottieFrameAt` (`animationTimeline.ts`).
- **Rendimiento con muchos stickers:**
  - un reproductor por archivo: las copias del mismo sticker se pintan una sola vez por fotograma;
  - resolución según cómo se ve en pantalla, por escalones (potencias de 2 entre 64 y 1024 px, `stickerResolution.ts`);
  - en pantalla, como mucho 30 fotogramas por segundo;
  - **máscaras de capa** (track mattes): lottie-web copia el canvas entero varias veces por máscara y fotograma. En la GPU cada copia espera a la GPU (un sticker con 5 máscaras, a 1024 px: frames de 92 ms en Chrome de escritorio, y el dibujo trabado en el móvil), así que el canvas de un sticker con máscaras va en la CPU (`willReadFrequently`, `hasTrackMattes` en `lottieFile.ts`): 7 ms, y se ve igual. Sin máscaras, la GPU va igual de rápida y no cambia nada. Además, lottie-web crea esos canvas auxiliares con el tamaño que tiene el canvas y no los cambia después: al cambiar de resolución (el sticker empieza a 64 px y crece enseguida, o con el zoom), uno con máscaras se vuelve a preparar (`destroy` y `loadAnimation`) en vez de usar `resize`; si no, la máscara borraba casi todo lo pintado debajo y se veía transparente;
  - **pintado por turnos**: como mucho 8 ms de stickers por frame de pantalla; los que no caben esperan al siguiente, así un teléfono lento no se traba (sus animaciones van más despacio).
  - Medido en Edge con stickers reales (512 × 512, de 36 a 136 capas), móvil emulado con la CPU 4 veces más lenta: 30 copias del mismo, 144 fps; 9 distintos, 62 fps (peor frame 35 ms; antes de pintar por turnos, 24 fps con frames de 110 ms).
- **Al exportar** (`features/export/utils/renderElements.ts`), cada sticker usa un lector aparte del lienzo (`openLottieReader`), con su propio canvas al **tamaño con que sale en el archivo** (como mucho 2048 px): es vectorial, así que sale nítido. Se pinta en el momento exacto de cada fotograma, sin turnos ni límite de 30 fps. Como con los GIFs, la imagen lleva el fotograma visible y el video de un lienzo dura 15 s. Medido en Edge: un lienzo de 1080 × 1080 con tres stickers reales se exporta como video en 4,5 s.

## Rendimiento

- **El editor se carga bajo demanda** (`src/app/EditorShell.tsx`).
  - **Qué lleva:** todo lo que usa Konva (y el reconciliador de react-konva), en su propio archivo.
  - **El inicio** solo descarga el JS principal (~115 KB gzip; el motor de pinceles va con el editor) y, cuando el navegador está libre, **precarga el editor** en segundo plano.
  - **Con una red lenta**, si se entra antes de que llegue, se ve "Cargando el editor" un momento.
- **Caché:** los archivos de `/assets` llevan hash y Vercel los sirve con caché de un año (`headers` en `vercel.json`).
- **Medido en Edge** con el build de producción y la red limitada a 150 ms / 1,6 Mbps:

  |                      | Antes (un solo JS) | Después |
  | -------------------- | ------------------ | ------- |
  | JS del inicio (gzip) | 240 KB             | 118 KB  |
  | Primer pintado (FCP) | 1,95 s             | 1,30 s  |
  | Inicio usable        | 1,65 s             | 1,0 s   |

- **Dibujar** no tiene tareas largas ni con la CPU 4× más lenta (frames de ~7 ms, p95). El cuello de botella era la descarga, no la ejecución.

## PWA (instalable y sin conexión)

- **Plugin:** `vite-plugin-pwa` (configuración en `vite.config.js`) genera el `manifest.webmanifest` y el service worker (`sw.js`, con Workbox). El navegador ofrece instalar la app con su icono (`public/pwa-*.png`, `maskable-512x512.png`, `favicon.svg`).
- **Sin conexión:**
  - toda la app (también el editor y el codificador de video, que se cargan aparte) queda en caché al instalarse el service worker, unos 1,3 MB (de ellos, unos 440 KB son el codificador de video). Así también se puede exportar un video sin conexión;
  - las **fuentes** se guardan la primera vez que se usan, o al abrir el panel «Fuente y estilo», y desde ahí también funcionan sin conexión.
- **Actualizaciones** (`features/update`): una versión nueva se descarga en segundo plano y se aplica **sin cerrar las pestañas**. El dibujo vive en memoria y recargar lo perdería, así que:
  - si no hay nada que perder (inicio sin documento), la app se recarga sola con la versión nueva; si se está eligiendo una foto, espera a que termine;
  - si hay algo abierto, la cabecera muestra **Actualizar**; con un dibujo, pide confirmación antes de recargar;
  - la app pregunta si hay versión nueva al abrirse, cada hora y al volver a su pestaña;
  - en el editor, **Buscar actualizaciones** (menú ⋮) pregunta en el momento y un aviso dice lo que encontró. Solo aparece con el service worker registrado (no en `npm run dev`).
  - al final del menú ⋮ se ve la versión que se está usando: la fecha y la hora de su build (`__BUILD_TIME__`, que pone `vite.config.js`).
- **Hosting (Vercel, configurado en `vercel.json`):**
  - hace falta **HTTPS** (en `localhost` funciona sin él); Vercel lo da siempre;
  - `sw.js` e `index.html` **no** deben tener caché larga, porque si no las versiones nuevas tardan en llegar. Vercel ya los sirve así por defecto (`max-age=0, must-revalidate`), por eso `vercel.json` solo cambia la caché de `/assets`;
  - `outputDirectory: "build"` hace falta porque Vercel busca `dist/` en los proyectos de Vite;
  - en otro hosting la app funciona igual, pero hay que repetir estas dos cosas en su configuración.

## Tests e2e

Los tests de `e2e/` usan la app como una persona, en un navegador real, con [Playwright](https://playwright.dev/) (configuración en `playwright.config.ts`).

- **Qué prueban:**
  - el inicio: los lienzos en blanco, abrir, soltar o pegar una foto y la confirmación antes de descartar;
  - el video: abrirlo y ver su primer fotograma, dibujar encima, la confirmación antes de descartarlo y el aviso si el archivo no se puede abrir;
  - su reproducción: que el lienzo sigue los fotogramas, pausar con el botón y con K, la barra de tiempo, silenciar y el desenfoque, que sigue al video;
  - exportar el video: que el MP4 se reproduce, su tamaño, su duración, su sonido y el dibujo en dos momentos distintos; en el móvil, también el paso "El video está listo";
  - el dibujo: el trazo, deshacer y rehacer, el slider de tamaño, el borrador, el resaltador sobre una foto y el zoom;
  - los pinceles: las figuras de Formas y su menú, y el Desenfoque sobre una foto y sobre la pintura (en pantalla y exportado);
  - los textos: escribir, editar, el degradado, moverlos, y duplicarlos y eliminarlos con la barra de debajo;
  - las imágenes: voltear una con la barra de debajo (en pantalla y exportada);
  - los GIFs: que uno insertado se mueve en el lienzo, y que un lienzo con un GIF se exporta como un MP4 de 15 s en el que el GIF se mueve;
  - los stickers: que uno `.json` y uno `.tgs` insertados se mueven en el lienzo, y que un lienzo con un sticker se exporta como un MP4 de 15 s en el que el sticker se mueve;
  - el fondo de color y de degradado, y arrastrar una mancha del degradado de manchas;
  - exportar: el nombre y el tamaño del PNG, y su contenido;
  - el teclado y la PWA sin conexión.
- **Contra el build de producción:** `npm run test:e2e` hace `npm run build` y lo sirve en el puerto 4180. Así se prueba lo mismo que se publica, con el service worker.
- **Dos pantallas:** escritorio (1280 × 800, ratón y teclado) y móvil (390 × 844, táctil). En el móvil los trazos y el pellizco son toques reales, y la hoja de compartir se cambia por una falsa que guarda el archivo.
- **Navegador:** el **Microsoft Edge** del equipo (`channel: "msedge"`), así que no hace falta `npx playwright install`.
- **Cómo se comprueba el lienzo:** leyendo los **píxeles** de capturas de pantalla y de la imagen exportada. Se decodifican en el propio navegador, sin librerías de imágenes.
- **Archivos de prueba** (`e2e/fixtures/`):
  - `foto.png`: 400 × 300, negra a la izquierda y blanca a la derecha;
  - `video.mp4`: 320 × 240, 2 segundos, H.264 con sonido AAC (un tono). También es negro a la izquierda y blanco a la derecha, y su franja de arriba es roja el primer segundo y azul el segundo: así un test sabe en qué momento del video está. Se generó una vez en Edge, dibujando en un canvas y codificándolo con mediabunny;
  - `animado.gif`: 64 × 64, un fotograma rojo y otro azul de 200 ms, en bucle. Se generó una vez escribiendo los bytes del GIF con un script de Node (sin comprimir: los navegadores no codifican GIF);
  - `sticker.json` y `sticker.tgs`: un Lottie hecho a mano de 64 × 64, 30 fps y 12 fotogramas, rojo los 6 primeros y azul los 6 últimos (200 ms cada color, como el GIF). El `.tgs` es el mismo JSON comprimido con gzip.
- **Si un test falla:** Playwright guarda una traza (capturas, DOM y red de cada paso) en `test-results/`. Se abre con `npx playwright show-trace <ruta>/trace.zip`. El informe HTML queda en `playwright-report/`.

## CI (GitHub Actions)

En cada PR y cada push a `dev` y `main`, GitHub ejecuta `.github/workflows/ci.yml` en sus servidores (Ubuntu). En la PR aparecen dos comprobaciones con ✅ o ❌.

| Comprobación                             | Pasos                                                                           | Para repetirlo en local                          |
| ---------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Formato, lint, tipos, tests y tamaño** | `npm ci` → `npm run check` → build → presupuesto de tamaño                      | `npm run check`, `npm run build && npm run size` |
| **Tests e2e (Playwright)**               | Solo si la anterior pasa. Los e2e en el Edge del runner, con hasta 2 reintentos | `npm run test:e2e`                               |

- **Si sale ❌:** en la PR, _Details_ lleva a la ejecución; se abre el paso en rojo para ver su salida. Después se repite el comando en local.
  - **Formato:** `npm run format` lo arregla.
  - **e2e:** el informe con capturas y trazas está en _Artifacts → informe-playwright_. Se descomprime y se abre con `npx playwright show-report <carpeta>/playwright-report`.
  - **Si al repetirlo pasa, era "flaky":** un fallo intermitente que conviene investigar.
- **Por qué en Linux:** distingue mayúsculas en los nombres de archivo y Windows no. Un import `./button` hacia `Button.tsx` funciona en Windows y falla aquí, como fallaría en muchos servidores.
- **Presupuesto de tamaño** (`scripts/check-bundle-size.js`):
  - mide con gzip el JS del **inicio** (lo que enlaza `build/index.html`), el del **video** (lo que solo se descarga para exportar un video, el de un video abierto o el de un lienzo con GIFs: el diálogo y el codificador, `VideoExportDialog-*` y `encodeVideo-*`), el de los **stickers** (lo que solo se descarga con el primer sticker: lottie-web y la lectura del archivo, `lottieSticker-*` y `lottieFile-*`) y el del **editor** (el resto);
  - falla si pasan de **121 kB**, **119 kB**, **59 kB** y **170 kB**: hoy son unos 120,7, 114, 57 y 166,5;
  - si un cambio necesita más, se sube el límite en ese archivo, en la misma PR, explicando por qué.
- **Acciones fijadas por commit (SHA):** el comentario indica la versión (`# v7.0.1`). **Dependabot** (`.github/dependabot.yml`) abre una vez al mes una PR a `dev` para actualizarlas, solo con versiones de más de 14 días. Empieza a funcionar cuando el archivo llega a `main`.
- **Coste:** gratis en repos públicos. En privados, el plan gratuito incluye unos 2.000 minutos al mes, y cada ejecución tarda unos 5. Un push nuevo a la misma PR cancela la ejecución anterior.
- **Opcional:** en GitHub, _Settings → Branches → Add branch ruleset_ (o _branch protection rule_) para `dev` y `main`, con _Require status checks to pass_. Así no se puede fusionar una PR en rojo.

## Estilos

- Los valores de diseño (colores, espaciado, radios, z-index) viven en `src/styles/tokens.css` y se usan con `var(--…)`.
- Todo el CSS son **CSS Modules** (`*.module.css`) y tokens; no hay CSS en JS.
- Iconos de **lucide-react** (cada uno se importa por separado). Si falta uno, se crea con `createLucideIcon` y el mismo trazo (ver `features/drawing/constants/brushIcons.ts`).
- Para botones usa `Button` o `IconButton` de `components/ui/Button`: son `<button>` reales, accesibles con teclado. `IconButton` exige `aria-label` y acepta `shortcut` para su tooltip, y `size`: `md` (por defecto, 45 px, cómodo para tocar) o `sm` (32 px, para barras compactas).
- Para valores numéricos usa `Slider` (Radix, con etiqueta y valor y el aspecto de siempre: pista de 6 px y pulgar blanco) y, en el borde del lienzo, `VerticalSlider` (barra al estilo de iOS, sin pulgar visible).

## Interfaz (Radix UI)

Las piezas interactivas de `components/ui` se apoyan en [Radix UI](https://www.radix-ui.com/) (paquete `radix-ui`), que resuelve el foco, el teclado y el ARIA:

- **`Panel`**: en el móvil es una **hoja inferior modal**, de hasta el 90 % del alto (`--sheet-max-height`) (se cierra con ✕, Escape, tocando fuera o deslizándola hacia abajo); en escritorio (≥ 900 px) es un **panel lateral no modal**: el lienzo sigue a la vista y se puede dibujar o elegir otro texto con él abierto. Al cerrarse, el foco vuelve al botón que lo abrió (`useReturnFocus`).
- **`Dialog`** y **`ConfirmDialog`** (exportar, borrar el dibujo), **`Menu`** (⋮; no es modal, para que una opción pueda abrir un diálogo, así que lleva debajo una capa invisible, `OverlayBackdrop`, que se queda con el toque de fuera: solo cierra el menú, sin dibujar en el lienzo ni pulsar otro botón; la llevan también los globos de color, y el de una parada deja un hueco sobre ella para poder arrastrarla con el globo abierto), **`ChoiceMenu`** (un menú para elegir una opción entre varias, con la elegida marcada: la figura del pincel Formas), **`Segmented`** (opciones excluyentes: un grupo de radio que se recorre con flechas; una opción con `isApart` va fuera del fondo gris, a su derecha, como ⋮ junto a «Dibujar | Texto», pero en el mismo grupo; entonces todo va en una cápsula con el fondo y el borde de las barras, como el centro de la cabecera), **`ResponsivePopover`** (un botón que abre un globo en escritorio y una hoja inferior en el móvil) y **`ColorControl`** (`ColorButton` que abre un `ColorPicker`, con campo hex, en un `ResponsivePopover`), **`ColorPopover`** (el selector en un globo que apunta a un elemento que ya existe, igual en escritorio y en el móvil: dentro de una hoja, otra hoja taparía lo que se edita) y **`ColorField`** (una muestra con su nombre, dentro de un panel, que abre su selector en un `ColorPopover`: los colores de «Fuente y estilo» y el de la parada del degradado del texto).
- **Iconos en los títulos:** `Panel` y `Dialog` aceptan `icon`, el del botón o la opción de menú que los abre (Fondo, Pinceles con el pincel activo, Exportar, Atajos de teclado, ¿Qué puedo insertar?). Es solo visual: el nombre accesible sigue siendo el título. Los que se abren desde un botón sin icono (Fuente y estilo, el color) y las confirmaciones no llevan. En la lista de atajos, cada atajo lleva también el icono de su botón o, si no tiene, uno de lucide que lo explique.
- **`Tooltip`**: solo con ratón o teclado, con el atajo de cada botón. No aparece cuando un panel devuelve el foco a su botón.
- Con un video: **`Slider`** de Radix en la barra de tiempo y **`ProgressBar`** (Radix Progress) en el avance de la exportación.
- Los atajos de teclado no actúan sobre la selección (Supr, Escape) si el foco está dentro de un panel o un menú.

## Stack

React 19 · Vite · Konva (react-konva) · Zustand · TypeScript · Radix UI · lucide-react · mediabunny (video) · lottie-web (stickers) · CSS Modules · Vitest + Testing Library · Playwright · ESLint + Prettier
