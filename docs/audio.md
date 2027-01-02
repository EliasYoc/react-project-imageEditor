# Audio

[← Volver al README](../README.md)

Una foto o un lienzo pueden llevar **un audio** (una canción, una nota de voz). Se elige un trozo de **15 a 60 s** (al añadirlo, el más largo que cabe) y suena en el video al exportar. Con un video abierto no se ofrece: el modo video, con varios audios mezclados con su sonido, queda para después (ver `PENDIENTES.md`).

## Lo que ve el usuario

- **Añadirlo:** + (Insertar) → «Audio» abre el selector de archivos (`useAddAudio`, en `features/audio/hooks`, que `EditorShell` pasa al [menú «Insertar»](interfaz.md#el-menú-insertar)). Si ya había uno, el nuevo lo sustituye. Formatos: MP3, M4A (AAC), WAV, OGG (Vorbis u Opus), FLAC y AAC suelto. Las canciones de Spotify, Apple Music o YouTube Music no se pueden elegir: no son archivos (lo dice «¿Qué puedo insertar?»).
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
- **La píldora** (`AudioChip`), con el panel cerrado: «♪ título ▶», flotando bajo el centro de la cabecera (el hueco `below` de `EditorHeader`, debajo de «Actualizar»). El título abre el panel y ▶ escucha el trozo sin abrirlo. Es de la interfaz: no sale al exportar. Lo que sí sale es la tarjeta de la canción (abajo).
- **Cuándo suena:** con el panel abierto (al elegir el archivo, cuando la onda está lista, y al abrirlo) o con el ▶ de la píldora. Mientras se arrastra no suena; al soltar (o tras una tecla, 150 ms sin más cambios) vuelve a sonar desde el inicio del trozo. Se para al cerrar el panel y al cambiar o quitar el audio, y se pausa al exportar un video. **⏸ y ▶** (`togglePreview`, en el panel y en la píldora) siguen desde el mismo segundo; en pausa, la línea azul del recortador se queda ahí. Si cambia el trozo o se cierra el panel, empieza desde el inicio. En otra pestaña o ventana se pausa y, al volver, sigue donde estaba; si el navegador no deja que suene sin un toque, el botón vuelve a ▶ al cabo de 1 s (`pauseWhileAway`).
- **Deshacer** devuelve el audio quitado, el trozo y el volumen, como en Fondo. Una foto nueva, un lienzo nuevo, un video y «Borrar todo definitivamente» lo quitan; «Borrar el dibujo», no. Un documento con audio pide confirmación al empezar otro (`selectHasDocumentContent`).

## La tarjeta de la canción

Un elemento del lienzo con la carátula, el título y el artista del audio, como el sticker de música de Instagram, que **sí sale al exportar**. Hay una como mucho, y solo con audio.

- **Elegirla:** en el panel Audio, debajo del recortador, «Tarjeta en el lienzo» (`MusicCardPicker`): una fila con «Sin tarjeta» y los seis estilos, que se desliza de lado en el móvil. Es un grupo de radio (`ToggleGroup` de Radix): las flechas pasan de uno a otro. Con una puesta, debajo, «Color: Carátula | Claro | Oscuro» (`Segmented`) y, en Claro y en Oscuro, una lista de 7 colores (`ColorSwatches`, la misma pieza que la hora y la fecha). Los textos y los iconos están en `features/audio/constants/musicCardOptions.ts`; la Píldora y la Polaroid no están en lucide y se dibujan con `createLucideIcon`.
- **Los estilos** (`editor/elements/musicCard/`, un archivo por estilo, con las medidas de los bocetos aprobados):
  - **Píldora:** la carátula, el título, el artista y cuatro barras que saltan con la música: los graves, los medios bajos, los medios y los agudos (`eqBarHeights`). Mientras se lee la canción, se mueven solas;
  - **Reproductor:** la barra que avanza con el trozo, los tiempos y los botones (solo dibujo). Con el color «Carátula», el fondo es la carátula desenfocada;
  - **Vinilo:** la carátula como funda y el disco asomando y girando (una vuelta cada 3,2 s), con la carátula en la etiqueta y el título debajo;
  - **Casete:** la cinta, con el título escrito a mano (Kalam) y las bobinas girando;
  - **Polaroid:** la carátula como foto instantánea, torcida 4°, con el título escrito a mano (Caveat). Es el único que no se mueve;
  - **Onda:** la onda del trozo, que se pinta del color de la tarjeta a medida que suena.
- **Los colores** (`musicCardPalette.ts`): «Carátula» sale del color medio de la carátula (pesa más lo más vivo), oscurecido hasta que el texto blanco tenga un contraste de 7:1. Así el artista, blanco al 78 %, pasa de 4,5:1. «Claro» y «Oscuro» tienen 7 fondos cada uno (`MUSIC_CARD_COLORS`, en `musicCardColors.ts`), en el mismo orden: al pasar de uno a otro se conserva el tono (rosa claro y vino). El primero es el blanco o el casi negro, con las barras del color de la carátula; en los demás, las barras son del tono del fondo. Un test comprueba que en todos se leen el título, el artista (4,5:1) y las barras (3:1). Sin carátula, grises y una nota musical en su sitio.
- **Un texto que no cabe** se desliza de lado (`slideOffset`): quieto 1,5 s, luego a 40 unidades por segundo, con una copia detrás para que la vuelta no salte. Vale para el título y para el artista, no para los tiempos.
- **Dónde sale una nueva** (`showMusicCard`): seleccionada, en modo Texto y en el centro de lo que se ve junto al panel abierto (en el móvil, la hoja tapa la mitad de abajo), con el 70 % del ancho visible. Si así se saliera del documento, se acerca lo justo para quedar dentro. Antes se preparan la carátula y las fuentes, para que salga entera.
- **Tocarla ya seleccionada** pasa al siguiente estilo (`changeStickerLook`, en `editor/stage`), sin mover su centro, su giro ni su tamaño. En su barra, «Estilo de la tarjeta» abre el panel Audio. También lo abre elegirla con el panel de otro sticker abierto, y entonces la canción suena; con Audio abierto, elegir otro sticker abre el suyo, y se para (`selectElement`, en el store). No se voltea (el texto saldría al revés) ni se duplica.
- **Su tiempo** (`editor/stage/musicCardClock.ts`; en un video, ver «En un video»): mientras suena el audio, el de lo que se oye (`audioPreview` le pasa `previewPosition`). Si no, el reloj de las animaciones, que recorre el trozo una y otra vez. Con el panel abierto y una tarjeta, el panel deja que el lienzo siga animándose (`keepAnimationsRunning`).
- **En el modelo:** `MusicCardElement` (`whatTask: "musicCard"`), un tercer tipo de elemento en el `log`, con `style`, `tone` y `color` (la posición en la lista; con «Carátula» no se usa). No copia el título, el artista ni la carátula: los lee de `audio`. Mide lo de su estilo (`MUSIC_CARD_SIZES`, en «unidades de tarjeta») por `scale`. El store: `addMusicCard`, `setMusicCardStyle` (recentra con `restyleMusicCard`, también girada) y `setAudio(null)`, que la quita en el mismo paso.
- **Pintarla:** `drawMusicCard` (Canvas 2D) pinta la tarjeta entera en un momento. `musicCardNodeConfig` la pone en un `Shape` de Konva que mide la tarjeta sin su sombra: el marco de selección, el imán y los toques usan solo la caja. El lienzo (`MusicCardNode`) y la exportación usan esa misma configuración. En el lienzo se pinta en cada repintado de su capa (nítida a cualquier zoom). Si se mueve, repinta la capa en cada frame: de 0,1 a 3 ms por tarjeta en el ordenador.
- **La carátula** se prepara una vez por archivo (`loadMusicCardCover`, como mucho 1024 px), con una copia de 8 × 8 que, ampliada, es el fondo desenfocado (`ctx.filter` no funciona en todos los Safari), y sus colores.
- **Al exportar** (`createElementsRenderer`): en el video, el segundo 0 es el inicio del trozo, como el sonido. En la imagen, sale como se ve en ese momento. Cuenta como animada si su estilo se mueve (`selectHasAnimatedElements`; entonces se eligen los fps) o si un texto se desliza.

## Modelo e historial (`editor/`)

- **`AudioClip`** (`editor/model/types.ts`): el `File` (sigue en el disco: no se carga entero en memoria), `title`, `artist`, `cover` (`Blob` o null), `duration`, y el trozo: `start`, `length`, `startsAt` (solo en un video: cuándo empieza a sonar, en segundos desde el principio de su trozo) y `volume` (de 0 a 1). También `peaks`, la energía de cada medio segundo (la onda), y `bandLevels`, lo que mueve las barras de la Píldora. Los dos son null hasta leer el archivo; a un dibujo guardado antes de tener `bandLevels` se le lee al abrirlo (`restoreWaveform`).
- **`editor/model/audioClip.ts`**, funciones puras: los límites (`MIN_CLIP_SECONDS` 15, `MAX_CLIP_SECONDS` 60), `createAudioClip` (el trozo más largo desde el principio, o el audio entero si dura menos), `moveClip` y `resizeClip` (sin salirse del audio), `fadesFor` y `clipWindow` (el tramo con su volumen y sus fundidos).
- **Fundidos:** 1 s al final si el trozo corta el audio (`FADE_OUT_SECONDS`; en uno de menos de 4 s, como los de un video, su última cuarta parte) y 10 ms al principio si no empieza en el 0 (evita un clic). Si el trozo llega al final del audio, acaba como el original.
- **El store:** `audio` va en el estado y en cada paso del historial: en una foto o un lienzo, en el del dibujo (`DocumentSnapshot`), como la capa de color; con un video, en el del video (`VideoSnapshot`), y los pasos del dibujo no lo llevan, así que deshacer un trazo no lo cambia. `setAudio(clip, mergeKey?)` es un paso; con `mergeKey` («audio-start», «audio-length», «audio-volume») los cambios de un gesto se juntan en uno (`endMergeOnRelease`). `completeAudio(previous, next)` cambia un audio por otro en el documento y en todo el historial sin crear un paso: lo usa `addAudioFile` para llevar el trozo a la parte más fuerte cuando termina de leer la onda, y `addAudioWaveform` pone la onda en los trozos que el usuario movió mientras tanto. `isEditingAudio` dice si el panel está abierto (`startAudioEditing` y `stopAudioEditing`): no va en el historial.

## En un video

- **Cuándo suena:** `startsAt` cuenta desde el principio del trozo del video, como en el MP4. Recortar ese principio no cambia la canción, igual que en TikTok: entra en el mismo momento y desde la misma parte, y en la línea de tiempo su barra va detrás del borde del video.
  - **Se calla donde acaba el trozo:** `audioInVideo` (`editor/model/videoAudio.ts`) calcula qué se oye, sin guardarlo, así que al alargar el video el audio vuelve entero. Si entraba después de ese final, se adelanta y se oye 1 s.
  - Suena una vez: no se repite.
  - **La línea de tiempo cuenta en segundos del archivo del video:** `PlayerTimeline` suma el principio del trozo para colocar la barra y lo resta al mover sus asas.
- **Añadirlo:** «Audio», en Insertar, lo pone desde el principio del trozo, empezando por su parte más fuerte, y abre Reproductor. `fillVideo` llena también el resto del video hasta donde llega el archivo: al alargar el trozo, la música sigue.
- **Su barra** (`AudioStrip`, en `features/video`) va debajo de la del video, las dos a la misma escala: lo que hay bajo la línea es lo que se ve y lo que suena. Lleva su título, que se queda a la vista aunque la barra se salga de la pantalla. Es azul, y lo que no suena de la canción, gris: sus colores están en `tokens.css` (`--color-audio-strip…`, `--color-audio-rest…`).
  - **Como mucho hay una barra seleccionada** (`selectedStripStore`): tiene las asas, y tocarla otra vez la suelta (ver [Video](video.md), «La línea de tiempo»). Al añadir un audio, o si vuelve al deshacer, sale seleccionada la suya (`watchSelectedStrip`), y a los lados se ve en gris el resto de la canción.
  - **Las asas** dicen cuándo entra y cuándo se calla, con 1 s como mínimo y sin salir del trozo del video (`trimAudioStart`, `trimAudioEnd`).
  - **Mantenerla pulsada y arrastrar** cambia qué parte de la canción suena entre las asas; un audio más corto que el trozo del video se mueve entero a otro momento (`slideAudio`). Sin mantenerla pulsada, arrastrarla recorre el video.
    - Son 340 ms (`HOLD_MS`), y mientras tanto el dedo puede moverse hasta 8 px (`HOLD_TOLERANCE`): quieto del todo no se queda. Entonces sale seleccionada, con el borde azul, y en Android vibra.
    - **El video se queda donde estaba** (`moveAudio`): la canción pasa por debajo de la línea. Si estaba en marcha, al soltar sigue, y se oye la parte nueva.
    - **El aviso,** debajo de las barras (`PlayerTimes`), sale con ella seleccionada: «Mantén pulsado para elegir otra parte» o «… para moverlo». Si ya suena entera, no sale.
    - Con el teclado no hace falta: la onda es un slider.
  - **Si llega al final del trozo, sigue por fuera** (`fillPastClip`): al alargar el video no queda un hueco sin música.
  - **La onda** (`AudioWave`, en `features/audio`) va a la escala del video, y solo se dibuja la parte que se ve. En uno corto caben varias barras en cada medio segundo de la onda: el detalle lo ponen las bandas (`bandLevels`).
  - **Su volumen** está en el botón del volumen, junto al del video (`VolumeMixer`), y se oye cambiar sin cortar el sonido.
  - **Quitarlo:** la papelera de encima, que sale con su barra seleccionada, como el disco de la tarjeta. Deshacer lo devuelve.
- **La tarjeta de la canción:** el disco, al lado de la papelera (`MusicCardButton`), abre su panel (`MusicCardPanel`), con el estilo y el color y nada más: el trozo y el volumen ya están en Reproductor. Es el mismo que abre «Estilo de la tarjeta» en Texto, donde se mueve. Una nueva no cambia de sección: se ve en Reproductor.
  - **Se ve todo el video** y avanza con lo que se oye (`musicCardTrack`, en `editor/stage/musicCardClock.ts`): antes de entrar el audio y después de callarse, se queda quieta.
  - **Es del dibujo, no del video:** los botones de deshacer de Reproductor no la quitan; «Sin tarjeta», sí. Al quitar el audio deja de verse, y vuelve con él.
- **Escuchar** (`editor/stage/videoAudioPlayback.ts`): suena al reproducir el video, con Web Audio. Un `<audio>` no sirve: en un iPhone, al reproducir un video con sonido, WebKit pausa los demás. Web Audio queda fuera de esa norma.
  - **El reloj es el del video.** Al empezar, seguir o saltar, el audio se coloca en el segundo del video, adelantado lo que tarda en oírse (`outputLatency`; con Bluetooth, mucho). Cada 250 ms se mira cuánto se desvía: si dos veces seguidas pasa de 80 ms, se vuelve a colocar. Medido en Edge, se queda a menos de 20 ms.
  - **Por partes de 1 s,** con 3 s por delante (`createSoundMix`, el mismo que al exportar): entero, un audio de 20 minutos ocuparía casi 500 MB.
  - **El permiso para sonar** se pide al reproducir (`unlockVideoAudio`), en el toque. Va en otro archivo, `videoAudioContext.ts`, porque la tecla K está en el JavaScript del inicio.
- **Al exportar** (`convertWithMusic`, en `encodeVideo.ts`), la pista de sonido del MP4 la hace la app con el sonido del video y el audio mezclados (`createSoundMix`, en `audioFile.ts`). No se mezcla dentro del sonido del video porque la música se cortaría si ese sonido falta o se acaba antes que la imagen.
  - **Por partes de 5 s,** al paso de la imagen: un video de 20 minutos no cabe en memoria. Cada archivo se lee de corrido, sin reiniciar el decodificador entre una parte y otra (se oiría).
  - **Los picos de la suma se bajan** (`limitPeaks`): dos sonidos fuertes a la vez no caben, y cortarlos en seco suena a roto.
  - El sonido del video se vuelve a codificar, así que exportar tarda algo más que sin audio. Si el navegador no sabe codificar sonido, el video sale con el suyo, sin el audio, y se avisa.

## Leer el archivo (`lib/audio/`, con mediabunny)

Va en `lib/` porque lo usan el panel y la exportación. `audioFile.ts` importa [mediabunny](https://mediabunny.dev) y se carga siempre bajo demanda (`import()`).

- **`readAudioInfo(file)`:** la pista de audio, si se puede decodificar (`canDecode`), la duración y los metadatos (título, artista y la carátula, la delantera si la hay). Un `Input` por archivo, guardado en un `WeakMap`: escuchar, mover y exportar vuelven a leer el mismo archivo.
- **`readAudioWaveform(file, …)`:** la onda (`peaks`) y las bandas (`bandLevels`). Decodifica el audio entero con `AudioSampleSink`, trozo a trozo, y solo guarda la energía de cada medio segundo (`createPeakMeter`, en `peaks.ts`): una canción de 4 minutos son 480 números en vez de 85 MB. Avisa del avance cada cuarto de segundo, para dibujar la onda mientras se llena, y se puede cancelar.
- **`createBandMeter`** (`bandMeter.ts`, que solo se carga al leer un archivo; `bandLevels.ts` lee lo medido al pintar): en la misma lectura, cuatro filtros separan graves, medios bajos, medios y agudos y miden cada uno **30 veces por segundo**. Cada golpe se compara con lo que suena un segundo antes y después: así las barras saltan también en una canción que suena siempre igual de fuerte. Sube de una vez y baja poco a poco. No se usa un `AnalyserNode`: solo mide lo que está sonando, y el video exportado no suena. Una canción de 4 minutos ocupa 29 kB y tarda 0,3 s más en leerse en el ordenador.
- **`loudestStart(peaks, length, duration)`** (`peaks.ts`): dónde empieza el trozo con más energía, casi siempre el estribillo. Es el inicio al elegir el archivo.
- **`renderAudioWindow(file, window)`:** solo el trozo (`AudioBufferSink.buffers(start, end)`), pasado por un `OfflineAudioContext` a **48 kHz** con un `GainNode` (volumen y fundidos, `gainEnvelope.ts`). Sale en estéreo, o en mono si el original lo es; 60 s ocupan unos 23 MB. Los 48 kHz son los que admite cualquier códec del MP4: Opus no admite 44,1 kHz.
- **La onda en el panel** (`features/audio/utils/waveform.ts`): un store con la onda del archivo que se muestra y un `WeakMap` con las ya leídas, así que deshacer «Quitar audio» o «Cambiar audio» no la vuelve a leer. Leer otro archivo cancela el anterior.

## Escuchar (`features/audio/utils/audioPreview.ts`)

Un único `AudioContext` para toda la app:

- **Se crea y se reanuda en un toque** (`unlockPreview`): «Audio» (en el menú Insertar), «Cambiar audio», el ▶, la píldora y el primer toque o tecla en el recortador. En iOS, un contexto que no nace o se reanuda en un gesto no suena. Por eso arrastrar solo para el sonido (`resetPreview`) sin suspender el contexto: al soltar vuelve a sonar sin gesto. Cerrar el panel (`stopPreview`) y ⏸ lo suspenden, para no gastar batería. En pausa se guardan el segundo y el trozo ya preparado, para seguir sin esperar (hasta 23 MB, que se sueltan al exportar); en otra pestaña o ventana también se suspende, sin perder por dónde iba.
- **iPhone en silencio:** si existe `navigator.audioSession` (Safari 17 o posterior), se pone `type = "playback"`, para que suene con el interruptor de silencio.
- **El bucle:** el trozo ya preparado (`renderAudioWindow`, con volumen 1) suena en un `AudioBufferSourceNode` con `loop`, sin huecos, y pasa por un `GainNode` con el volumen del documento, que cambia en vivo. En iOS no se puede cambiar el volumen de un `<audio>`.
- **Por dónde va** (`previewPosition`): `(currentTime − inicio) % duración`, o null si no suena; `previewHead` da también dónde se quedó en pausa, para la línea azul del recortador, que se redibuja con `requestAnimationFrame` solo mientras suena.

## El recortador y el mapa (`AudioTrimmer`, `AudioOverview`)

Se dibujan en un canvas (`waveformDrawing.ts`): una canción de 20 min tiene 2400 barras, demasiados `div`. Solo se pintan las que se ven.

- **Medidas:** una barra de 2 px cada 4 px. La ventana del trozo más largo mide siempre 240 px, que caben en la hoja de un móvil, y de ahí sale la escala (`trimmerScale`): **4 px por segundo** en una canción de 1 minuto o más y hasta 8 en un audio de 30 s o menos (una barra por cada medio segundo de la onda). La ventana empieza al 16,5 % del ancho, con onda a la vista a su izquierda. Un audio entero llena todo el ancho.
- **Colores:** variables CSS en el `.module.css` de cada canvas (`--wave-color`, `--selected-wave-color`…), que el dibujo lee con `getComputedStyle`.
- **Arrastrar:** con `setPointerCapture`. Al soltar, la velocidad del dedo en los últimos 80 ms da hasta dónde se desliza (`velocidad × 325 ms`). Ese sitio final va al documento en el `pointerup`, antes de que `endMergeOnRelease` cierre el paso: el arrastre con su deslizamiento es **un solo paso** del historial. La onda llega hasta allí con una curva exponencial.
- **La línea azul** (lo que suena) también se arrastra, y con teclado es un slider más («Momento que suena»): `seekPreview` salta a otro segundo del trozo ya preparado, sin esperar. Mientras se arrastra sigue sonando lo de antes, y los tiempos de debajo dan paso al segundo de la canción donde está la línea; el sonido salta al soltarla; en pausa, sigue en pausa. No cambia el documento ni el historial. **Un toque** dentro de la ventana salta a ese punto, y fuera de ella el trozo vuelve a empezar: hasta que el dedo no se mueve 4 px (`TAP_TOLERANCE`) no es un arrastre, y sigue sonando. En un audio que se usa entero se toca o se arrastra en cualquier sitio (`.seekArea`). La línea la dibuja el canvas; lo que se toca es un `div` invisible de 32 px que la sigue, y que al final del trozo se queda a la izquierda del asa para no taparla.

## Exportar (`features/export/`)

- **El diálogo:** con audio, Exportar deja elegir imagen o video (`selectExportsAsVideo`: algo se mueve o hay audio). El video dura lo que el trozo (`contentVideoSeconds`) y la descripción lo dice: «Se guarda en MP4 a 1080 × 1080 px y 30 fps, 15 segundos, con sonido.». Si nada se mueve, va a **30 fps sin preguntar** (`STILL_FRAME_RATES`): los fps no cambian lo que se ve. La imagen sale sin sonido, como siempre.
- **`exportAnimation`** prepara el trozo con el volumen del documento (`renderAudioWindow` con `clipWindow`) a la vez que el compositor, y se lo pasa a `encodeFrames`. Los GIFs, los stickers y las manchas animadas se repiten hasta el final.
- **`encodeFrames`:** el sonido va en **AAC**, o en **Opus** si el navegador no sabe codificar AAC (Firefox, Chrome en Linux) (`getFirstEncodableAudioCodec`). Sin ninguno (Safari 18 o anterior), el video sale sin sonido y se avisa: «El video se exportó sin sonido» (`hasLostSound`). El sonido se añade en trozos de 1 s, hasta uno por delante de cada fotograma: así las dos pistas avanzan juntas y mediabunny no espera a una de ellas.

## Peso

mediabunny va en su propio archivo de JavaScript, `mediabunny-*.js` (~126 kB con gzip). Su nombre está fijo en `vite.config.js` (`codeSplitting.groups`) porque lo comparten la lectura del audio y la exportación del video, y `scripts/check-bundle-size.js` lo cuenta en **Video**, no en Editor. Leer MP3, WAV, OGG, FLAC y AAC le suma unos 16 kB, que también descarga quien solo exporta un video. El panel, el recortador, la escucha y la píldora suman unos 5 kB al editor; la tarjeta de la canción, unos 7,5 kB más (sus seis estilos, su nodo y su sección del panel), y 0,5 kB al inicio (el store lleva sus acciones y las medidas de cada estilo).

## Sin comprobar todavía

- **En un iPhone:** que el contexto creado en el toque suene, el interruptor de silencio con `audioSession`, el volumen y el selector de archivos (abre Archivos).
- **Opus dentro del MP4** (lo que sale en Firefox): si lo abren WhatsApp, Instagram y la app Fotos de Windows. Si no, la alternativa decidida es exportar sin sonido con el aviso.
- **Lo que tarda la onda** de un audio largo en un móvil lento.
- **La tarjeta en un móvil lento:** lo que cuesta repintarla en cada frame (el Reproductor con su fondo desenfocado es el más caro). Si cuesta, el fondo se guardaría ya pintado.
- **El brillo del Vinilo** no sale sin `createConicGradient` (Safari 16.0 o anterior); el disco gira igual.
