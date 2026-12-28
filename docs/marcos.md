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

## Modelo y store

- **`PhotoFrameElement`** (`whatTask: "photoFrame"`): `src` (la foto original, entera), `crop` (qué cuadrado se ve: `x` e `y` de 0 a 1, y `zoom` desde 1), `design`, `color`, `title`, `photoDate`, `customDate` e `isDateShown`.
- **El store:** `addPhotoFrames` (una o varias, en un solo paso del historial), `editPhotoFrames` (cambia varias en un paso), `startPhotoFrameEditing`, `stopPhotoFrameEditing` y `editingPhotoFrameId`. Los demás cambios van por `editElement`.
- **Su foto es un archivo del usuario:** se guarda con el dibujo y se suelta cuando ya no la usa nadie (`hasSourceFile`; ver [Guardado automático](guardado-automatico.md)).

## Tests

- `photoFrame.test.ts`: cómo se escribe la fecha y cuál se ve.
- `editorStore.test.ts` («fotos con marco»): poner varias, cambiar varias, duplicar y el panel al deshacer.
- `drawingRecord.test.ts` y `watchUnusedFiles.test.ts`: la foto de un marco se guarda, vuelve y no se suelta mientras se usa.
