# Audio en la foto y el lienzo

[← Volver al README](../README.md)

Una foto o un lienzo pueden llevar **un audio** (una canción, una nota de voz). Se elige un trozo de **15 a 30 s** y suena en el video al exportar. Con un video abierto no se ofrece: el modo video, con varios audios mezclados con su sonido, queda para después (ver `PENDIENTES.md`).

## Lo que ve el usuario

- **Añadirlo:** + (Insertar) → «Añadir audio» abre el selector de archivos (`useAddAudio`, en `features/audio/hooks`, que `EditorShell` pasa al menú con `extraItems`). Si ya había uno, el nuevo lo sustituye. Formatos: MP3, M4A (AAC), WAV, OGG (Vorbis u Opus), FLAC y AAC suelto. Las canciones de Spotify, Apple Music o YouTube Music no se pueden elegir: no son archivos (lo dice «¿Qué puedo insertar?»).
- **Se comprueba al elegirlo**, una vez (`addAudioFile`), con un aviso si no vale:
  - el navegador no tiene WebCodecs de audio (`AudioDecoder`, Safari 18 o anterior): «Este navegador no puede añadir audio. Actualízalo para usar esta función»;
  - no tiene pista de sonido: «Este archivo no tiene sonido»;
  - no es un formato que se lea, o el navegador no decodifica su códec: «Este navegador no puede leer este audio. Prueba con un MP3 o un M4A»;
  - dura más de **20 minutos** (`MAX_AUDIO_SECONDS`): «El audio dura más de 20 minutos». Leer la onda de un audio así ya tarda unos segundos en un móvil.
- **El panel Audio** (`AudioPanel`, el `Panel` de siempre: hoja abajo en el móvil, lateral en el ordenador) se abre al elegirlo:
  - la carátula es el botón ▶/⏸ (un cuadro gris si el archivo no trae); al lado, el título (o el nombre del archivo), «Artista · 3:42» y el altavoz, que abre el slider «Volumen». Su icono dice el nivel;
  - ⋮ tiene «Cambiar audio» y «Quitar audio»;
  - la canción entera en pequeño (`AudioOverview`) con el trozo marcado, y el recortador (`AudioTrimmer`) con los tiempos debajo: «0:42 – 0:57 · 15 s»;
  - un audio de **15 s o menos se usa entero**: sin asa ni mapa pequeño, y la descripción lo dice.
- **El recortador:** una ventana fija con el trozo y la onda debajo. Se arrastra la onda para mover el trozo (al soltarla rápido sigue deslizándose y frena, como en Instagram) y el asa de la derecha cambia la duración de segundo en segundo, sin mover el inicio. Con teclado son dos sliders, «Inicio del trozo» («De 0:42 a 0:57») y «Duración del trozo» («15 segundos»): las flechas mueven 1 s, Mayús o RePág/AvPág 10 s (`handleStepKeys`), e Inicio y Fin van a los extremos.
- **La píldora** (`AudioChip`), con el panel cerrado: «♪ título ▶», flotando bajo el centro de la cabecera (el hueco `below` de `EditorHeader`, debajo de «Actualizar»). El título abre el panel y ▶ escucha el trozo sin abrirlo. Es de la interfaz: no sale al exportar.
- **Cuándo suena:** con el panel abierto (al elegir el archivo, cuando la onda está lista, y al abrirlo) o con el ▶ de la píldora. Mientras se arrastra no suena; al soltar (o tras una tecla, 150 ms sin más cambios) vuelve a sonar desde el inicio del trozo. Se para al cerrar el panel, al ocultar la pestaña, al exportar un video y al cambiar o quitar el audio.
- **Deshacer** devuelve el audio quitado, el trozo y el volumen, como en Fondo. Una foto nueva, un lienzo nuevo, un video y «Borrar todo definitivamente» lo quitan; «Borrar el dibujo», no. Un documento con audio pide confirmación al empezar otro (`selectHasDocumentContent`).

## Modelo e historial (`editor/`)

- **`AudioClip`** (`editor/model/types.ts`): el `File` (sigue en el disco: no se carga entero en memoria), `title`, `artist`, `cover` (`Blob` o null), `duration`, y el trozo: `start`, `length` y `volume` (de 0 a 1).
- **`editor/model/audioClip.ts`**, funciones puras: los límites (`MIN_CLIP_SECONDS` 15, `MAX_CLIP_SECONDS` 30), `createAudioClip` (el trozo más corto desde el principio, o el audio entero), `moveClip` y `resizeClip` (sin salirse del audio), `fadesFor` y `clipWindow` (el tramo con su volumen y sus fundidos).
- **Fundidos:** 1 s al final si el trozo corta el audio (`FADE_OUT_SECONDS`) y 10 ms al principio si no empieza en el 0 (evita un clic). Si el trozo llega al final del audio, acaba como el original.
- **El store:** `audio` va en el estado y en cada paso del historial (`DocumentSnapshot`), como la capa de color. `setAudio(clip, mergeKey?)` es un paso; con `mergeKey` («audio-start», «audio-length», «audio-volume») los cambios de un gesto se juntan en uno (`endMergeOnRelease`). `completeAudio(previous, next)` cambia un audio por otro en el documento y en todo el historial sin crear un paso: lo usa `addAudioFile` para llevar el trozo a la parte más fuerte cuando termina de leer la onda.

## Leer el archivo (`lib/audio/`, con mediabunny)

Va en `lib/` porque lo usan el panel y la exportación. `audioFile.ts` importa [mediabunny](https://mediabunny.dev) y se carga siempre bajo demanda (`import()`).

- **`readAudioInfo(file)`:** la pista de audio, si se puede decodificar (`canDecode`), la duración y los metadatos (título, artista y la carátula, la delantera si la hay). Un `Input` por archivo, guardado en un `WeakMap`: escuchar, mover y exportar vuelven a leer el mismo archivo.
- **`readAudioPeaks(file, …)`:** la onda. Decodifica el audio entero con `AudioSampleSink`, trozo a trozo, y solo guarda la energía de cada medio segundo (`createPeakMeter`, en `peaks.ts`): una canción de 4 minutos son 480 números en vez de 85 MB. Avisa del avance cada cuarto de segundo, para dibujar la onda mientras se llena, y se puede cancelar.
- **`loudestStart(peaks, length, duration)`** (`peaks.ts`): dónde empieza el trozo con más energía, casi siempre el estribillo. Es el inicio al elegir el archivo.
- **`renderAudioWindow(file, window)`:** solo el trozo (`AudioBufferSink.buffers(start, end)`), pasado por un `OfflineAudioContext` a **48 kHz** con un `GainNode` (volumen y fundidos, `gainEnvelope.ts`). Sale en estéreo, o en mono si el original lo es; 30 s ocupan unos 11 MB. Los 48 kHz son los que admite cualquier códec del MP4: Opus no admite 44,1 kHz.
- **La onda en el panel** (`features/audio/utils/waveform.ts`): un store con la onda del archivo que se muestra y un `WeakMap` con las ya leídas, así que deshacer «Quitar audio» o «Cambiar audio» no la vuelve a leer. Leer otro archivo cancela el anterior.

## Escuchar (`features/audio/utils/audioPreview.ts`)

Un único `AudioContext` para toda la app:

- **Se crea y se reanuda en un toque** (`unlockPreview`): «Añadir audio», «Cambiar audio», el ▶, la píldora y el primer toque o tecla en el recortador. En iOS, un contexto que no nace o se reanuda en un gesto no suena. Por eso arrastrar solo para el sonido (`pausePreview`) sin suspender el contexto: al soltar vuelve a sonar sin gesto. Cerrar el panel, ⏸ u ocultar la pestaña lo suspenden (`stopPreview`), para no gastar batería.
- **iPhone en silencio:** si existe `navigator.audioSession` (Safari 17 o posterior), se pone `type = "playback"`, para que suene con el interruptor de silencio.
- **El bucle:** el trozo ya preparado (`renderAudioWindow`, con volumen 1) suena en un `AudioBufferSourceNode` con `loop`, sin huecos, y pasa por un `GainNode` con el volumen del documento, que cambia en vivo. En iOS no se puede cambiar el volumen de un `<audio>`.
- **Por dónde va** (`previewPosition`): `(currentTime − inicio) % duración`, para la línea azul del recortador, que se redibuja con `requestAnimationFrame` solo mientras suena.

## El recortador y el mapa (`AudioTrimmer`, `AudioOverview`)

Se dibujan en un canvas (`waveformDrawing.ts`): una canción de 20 min tiene 2400 barras, demasiados `div`. Solo se pintan las que se ven.

- **Medidas:** una barra de 2 px cada 4 px, una por cada medio segundo: **8 px por segundo** (`TRIMMER_PX_PER_SECOND`), así que 30 s miden 240 px y caben en la hoja de un móvil. La ventana empieza al 16,5 % del ancho, con onda a la vista a su izquierda. Un audio entero llena todo el ancho.
- **Colores:** variables CSS en el `.module.css` de cada canvas (`--wave-color`, `--selected-wave-color`…), que el dibujo lee con `getComputedStyle`.
- **Arrastrar:** con `setPointerCapture`. Al soltar, la velocidad del dedo en los últimos 80 ms da hasta dónde se desliza (`velocidad × 325 ms`). Ese sitio final va al documento en el `pointerup`, antes de que `endMergeOnRelease` cierre el paso: el arrastre con su deslizamiento es **un solo paso** del historial. La onda llega hasta allí con una curva exponencial.

## Exportar (`features/export/`)

- **El diálogo:** con audio, Exportar deja elegir imagen o video (`selectExportsAsVideo`: algo se mueve o hay audio). El video dura lo que el trozo (`animationVideoSeconds`) y la descripción lo dice: «Se guarda en MP4 a 1080 × 1080 px y 30 fps, 15 segundos, con sonido.». Si nada se mueve, va a **30 fps sin preguntar** (`STILL_FRAME_RATES`): los fps no cambian lo que se ve. La imagen sale sin sonido, como siempre.
- **`exportAnimation`** prepara el trozo con el volumen del documento (`renderAudioWindow` con `clipWindow`) a la vez que el compositor, y se lo pasa a `encodeFrames`. Los GIFs, los stickers y las manchas animadas se repiten hasta el final.
- **`encodeFrames`:** el sonido va en **AAC**, o en **Opus** si el navegador no sabe codificar AAC (Firefox, Chrome en Linux) (`getFirstEncodableAudioCodec`). Sin ninguno (Safari 18 o anterior), el video sale sin sonido y se avisa: «El video se exportó sin sonido» (`hasLostSound`). El sonido se añade en trozos de 1 s, hasta uno por delante de cada fotograma: así las dos pistas avanzan juntas y mediabunny no espera a una de ellas.

## Peso

mediabunny va en su propio archivo de JavaScript, `mediabunny-*.js` (~126 kB con gzip). Su nombre está fijo en `vite.config.js` (`codeSplitting.groups`) porque lo comparten la lectura del audio y la exportación del video, y `scripts/check-bundle-size.js` lo cuenta en **Video**, no en Editor. Leer MP3, WAV, OGG, FLAC y AAC le suma unos 16 kB, que también descarga quien solo exporta un video. El panel, el recortador, la escucha y la píldora suman unos 5 kB al editor.

## Sin comprobar todavía

- **En un iPhone:** que el contexto creado en el toque suene, el interruptor de silencio con `audioSession`, el volumen y el selector de archivos (abre Archivos).
- **Opus dentro del MP4** (lo que sale en Firefox): si lo abren WhatsApp, Instagram y la app Fotos de Windows. Si no, la alternativa decidida es exportar sin sonido con el aviso.
- **Lo que tarda la onda** de un audio largo en un móvil lento.
