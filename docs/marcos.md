# Marcos de foto

[← Volver al README](../README.md)

Una foto con marco es un elemento del lienzo: una foto cuadrada con un marco, un título y la fecha en que se tomó. Hay 12 marcos con 3 colores cada uno. Se pueden poner varios.

## Los diseños (`editor/elements/photoFrame/`)

- **Los 12:** Polaroid, Explorador, Cuadro, Tendedero, Película, Sello, Se busca, Periódico, Ventana, Publicación, Papel picado y Álbum. Las medidas y los colores son los del boceto aprobado.
  - **Explorador** es una enciclopedia de bolsillo sin nombre ni logos de ninguna marca: no se le puede llamar «Pokédex», que es una marca registrada.
- **`designs/`:** un archivo por marco. Cada uno crea su pintor con `createFramePainter`: lo que mide (`size`), el lado de la foto (`photoSide`), sus tres colores (`tones`, cada uno con el `swatch` de su círculo en el panel) y su dibujo (`draw`). Trabajan en las unidades del boceto, con el origen en el centro.
- **`drawPhotoFrame.ts`:** la tabla de pintores (`PHOTO_FRAME_PAINTERS`), que da también el orden de los marcos, y `drawPhotoFrame`, que pinta un elemento con su foto ya recortada.
- **Un marco mide siempre lo mismo,** con título y fecha o sin ellos. Sin texto, algunos cambian por dentro: Cuadro se queda sin placa y centra la foto.
- **La fecha que se ve** (`shownFrameDate`) es la de la foto (`photoDate`) o, si no la trae, la que escribe el usuario (`customDate`). Cada marco la escribe a su manera (`frameDates.ts`).
- **`frameCanvas.ts`:** lo que comparten: degradados, sombras, reflejos, el grano del papel y los textos que se encogen para caber y, si ni así caben, acaban en «…» (`fitText`). El texto y las sombras salen de `timeDate/stickerCanvas.ts`, como en la hora y la fecha.
- **Lo que parece al azar** (el grano, los bordes rotos, las vetas) sale de una semilla fija: el marco se ve igual en el lienzo, en el panel y en la imagen exportada.
- **`photoFrameFonts.ts`:** las fuentes de cada marco, una o dos, todas ya en la app. Cada marco espera solo a las suyas.
- **Añadir un marco:** su nombre en `PhotoFrameDesign` (`editor/model/types.ts`), su archivo en `designs/`, su línea en `PHOTO_FRAME_PAINTERS` y sus fuentes. TypeScript avisa si falta algo.

## Poner marcos (`features/photo-frame`)

- **«Marco», en el menú «Insertar»,** deja elegir una o varias fotos (`useAddPhotoFrames`). `openPhotoFrames` las pone en un solo paso del historial, en modo Texto, y abre el panel de la última. En una foto, un lienzo y un video.
- **Como mucho 10 a la vez:** si se eligen más, entran las 10 primeras y sale un aviso. Lo que no es una foto, o no se puede abrir, se avisa como en «Archivos», y las demás se ponen igual.
- **Cómo empieza:** en Polaroid blanco, o con el marco y el color del último que se puso; sin título; y con la fecha a la vista si la foto la trae. Una foto vertical empieza un poco más arriba de la mitad, para no cortar las cabezas (`START_CROP`). Un GIF sale quieto.
- **Dónde:** en el centro de lo que se verá del documento junto al panel (`visibleDocumentBesidePanel`), con el lado mayor al 60 % del lado más corto de lo que se ve. Varias salen repartidas en filas, lo más grandes que quepan sin taparse (`frameGrid`). Si ya hay un marco justo ahí, los nuevos se mueven como al duplicar (`freeStickerSpot`, en `editor/stage/placeBesidePanel.ts`, que también usan la hora y la fecha).
- **La fecha** (`readPhotoDate`): el día en que se tomó, de los datos EXIF que guarda la cámara (`DateTimeOriginal`), en un JPEG o un HEIC. Son pocas líneas propias: una biblioteca como `exifr` no hace falta para una sola etiqueta. Muchas apps (WhatsApp, por ejemplo) borran esos datos al enviar la foto, y Safari puede quitarlos al convertirla ([207088](https://bugs.webkit.org/show_bug.cgi?id=207088), [263192](https://bugs.webkit.org/show_bug.cgi?id=263192)). Nunca se usa la fecha del archivo: en una foto descargada es la del día de la descarga.
- **El archivo** se inserta con `objectUrlFor`, de `features/images`: la misma foto puesta dos veces comparte archivo.

## El panel «Marco»

Se abre al poner los marcos y con el lápiz de la barra (`PhotoFrameEditButton`). Con él abierto, tocar otro marco pasa a ese.

- **La vista previa** (`PhotoFramePreview`): arrastrar sobre ella mueve la foto dentro del marco; con el teclado, las flechas (con Mayús, 10 veces más). La foto sigue al dedo (`movedCrop`); en el eje donde no sobra foto no se mueve. «Acercar la foto» va del 100 al 300 %, y el icono de al lado (`InfoTooltip`) explica que la foto se puede mover.
- **Mientras se mueve no se abre la foto original.** Con el panel abierto hay una copia pequeña de la foto entera (768 px de lado corto; `openFrameDraft`), y de ella salen la vista previa y el lienzo (`editFrameCrop`). El recorte nítido se hace al parar 150 ms (`useFramePhoto`). Medido en Edge, en la versión compilada y con la CPU 4 veces más lenta: unos 14 ms por cuadro y 28 el peor. En el modo de desarrollo va mucho más lento: no sirve para medir.
- **«Título»:** 30 letras como mucho. **«Cambiar foto»** deja el título, el marco y el color, y empieza de nuevo el recorte y la fecha.
- **«Mostrar la fecha»:** la que trae la foto solo se muestra o se esconde. Si no la trae, sale el campo «Fecha» (`DateInput`, el mismo del sticker de fecha).
- **«Marco»:** los 12, con la foto y los textos del usuario y en su primer color. Se repintan 250 ms después del último cambio, uno por frame de pantalla (`paintFrameCards`). Elegir otro no cambia el color ni mueve el centro.
- **«Usar en todos»:** pone el marco y el color de este a los demás, en un solo paso del historial. Solo sale con 4 marcos o más y pregunta antes (lo pidió el dueño).
- **Un arrastre, un movimiento del slider o lo escrito seguido** es un solo paso del historial.

## En el lienzo

- **`framePhotos.ts`:** recorta la foto en un cuadrado de 1024 px como mucho (4 MB) y no guarda la original abierta (una de 12 MP ocupa 48 MB). Las fotos se abren de una en una, para que un móvil no se quede sin memoria. De cada foto se guardan los tres últimos recortes, para deshacer sin esperar; dos marcos con la misma foto y el mismo recorte los comparten. Se sueltan con el archivo (`releaseFramePhotos`).
- **`PhotoFrameNode`** (`editor/stage`): no se ve hasta tener su foto y las fuentes de su diseño. Con un recorte nuevo, sigue el anterior hasta que está listo. Descarga antes las fuentes del diseño siguiente, para que al tocarlo no desaparezca un momento.
- **Al moverlo solo se copia:** `photoFrameNodeConfig` lo pinta con `paintWithRaster` (ver [Hora y fecha](hora-fecha.md)), con un margen de 24 unidades (`FRAME_BLEED`) para que la sombra no salga cortada. Medido en Edge con 4 marcos y una foto de 12 MP: 0,14 ms por repintado al arrastrar uno, unos 8 ms al cambiar de diseño y 74 ms al abrir y recortar la foto. En un iPhone va fluido (probado por el dueño el 28/12/2026, sin medir).
- **Tocarlo ya seleccionado** pasa al siguiente diseño sin mover su centro (`changeStickerLook`, `photoFrameDesignPatch`).
- **Su barra** no lleva Voltear (el texto saldría al revés), pero sí Duplicar.

## Al exportar

- **En la imagen y en el video** (`features/export/utils/renderElements.ts`) se pinta con el mismo `photoFrameNodeConfig` que en el lienzo. Los 12, comparados píxel a píxel con el lienzo: menos de 1 de diferencia media (de 255).
- **La foto se recorta otra vez de la original** (`cropOriginalPhoto`), con los píxeles que ocupa en el archivo y sin ampliarla: una foto grande sale más nítida que en el lienzo.
- **No se mueve:** un lienzo con marcos y nada animado se exporta como imagen. En un video, el marco se pinta una vez y después solo se copia: 60 fotogramas con los 12 marcos, 5 ms en Edge.

## Modelo y store

- **`PhotoFrameElement`** (`whatTask: "photoFrame"`): `src` (la foto original, entera), `crop` (qué cuadrado se ve: `x` e `y` de 0 a 1, y `zoom` desde 1), `design`, `color`, `title`, `photoDate`, `customDate` e `isDateShown`.
- **El store:** `addPhotoFrames` (una o varias, en un solo paso del historial), `editPhotoFrames` (cambia varias en un paso), `startPhotoFrameEditing`, `stopPhotoFrameEditing` y `editingPhotoFrameId`. Los demás cambios van por `editElement`.
- **Su foto es un archivo del usuario:** se guarda con el dibujo y se suelta cuando ya no la usa nadie (`hasSourceFile`; ver [Guardado automático](guardado-automatico.md)).

## Tests

- `photoFrame.test.ts`: cómo se escribe la fecha y cuál se ve.
- `readPhotoDate.test.ts`: la fecha en los dos órdenes de bytes, sin EXIF, con un día que no existe y con el EXIF cortado.
- `frameGrid.test.ts`: varios marcos caben y no se tapan.
- `framePhotos.test.ts`: el recorte, que las fotos se abren de una en una, qué recortes se guardan y la copia pequeña para mover la foto.
- `movedCrop.test.ts`: la foto sigue al dedo, hasta su borde.
- `changeStickerLook.test.ts`: los 12 diseños, sin mover el centro. `stickerRaster.test.ts`: el margen de la copia.
- `editorStore.test.ts` («fotos con marco»): poner varias, cambiar varias, duplicar y el panel al deshacer.
- `e2e/photo-frame.spec.ts`: poner una foto con fecha (`foto-con-fecha.jpg`), escribir el título y exportarla, y recargar la página con un marco puesto.
- `drawingRecord.test.ts` y `watchUnusedFiles.test.ts`: la foto de un marco se guarda, vuelve y no se suelta mientras se usa.
