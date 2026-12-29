# Hora y fecha

[← Volver al README](../README.md)

Los stickers de hora y de fecha son elementos del lienzo. Cada uno tiene 8 diseños con 3 colores cada uno, y se dibuja en 2D con el texto nítido a cualquier zoom. La hora puede estar quieta o moverse. Se pueden poner varios de cada tipo, en la foto, el lienzo y el video, y salen en la imagen y en el video exportados.

**Por qué la hora es fija:** el sticker muestra la hora que tenía al ponerlo, o la que escriba el usuario, y no sigue corriendo. En una foto o un video publicado, una hora que corre mostraría la del momento de exportar, no la de la foto. «Ahora» y «Hoy» la vuelven a poner al momento actual, una vez.

## Lo que ve el usuario

- **Ponerlos:** + (Insertar) → «Hora» o «Fecha» (`openTime` y `openDate`, en `features/time-date/utils/openTimeDate.ts`, que `EditorShell` pasa al [menú «Insertar»](interfaz.md#el-menú-insertar), también en un video). Sale seleccionado, en modo Texto y con su panel abierto.
  - **Dónde:** en el centro de lo que se verá junto al panel, como el clima (`newStickerSpot`, en `editor/stage/placeBesidePanel.ts`, que comparten). El cuadrado de las cards del panel (200 unidades) mide el 40 % del lado más corto de lo que se ve, y el sticker queda dentro del documento. Si ya hay otro sticker de hora o de fecha con el centro ahí, se mueve como al duplicar (`cascadeOffset`) hasta un sitio libre.
  - **Cómo empieza la hora:** la de ahora, en Píldora, con el primer color y Animado (así, exportar propone un video; con Quieto, una imagen). 12 h o 24 h según el idioma del navegador (`navigator.language`: 12 h en español de México o en inglés de Estados Unidos, 24 h en español de España). Se usa el idioma del navegador y no el de `Intl` por defecto, que en Edge es la región del sistema.
  - **Cómo empieza la fecha:** la de hoy, en Calendario y con el primer color.
  - **Si ya hay otro del mismo tipo,** el nuevo copia su diseño, su color y (en la hora) su formato. El movimiento empieza siempre en Animado.
  - Antes de ponerlo se cargan sus fuentes: su caja se mide con el texto.
- **El panel «Hora» o «Fecha»** (`TimeDatePanel`, uno para los dos, con el `Panel` de siempre e `isCompactSheet`):
  - **La vista previa** (`TimeDatePreview`, 132 px, con el fondo gris del boceto): el sticker como queda. Una hora Animado se mueve con su propio reloj (`onPageFrame`) y solo se repinta cuando cambia lo que se ve (`timeMotionKey`).
  - **«Hora»** (`TimeField`): la hora, los minutos, «Ahora» y, en 12 h, «a. m. | p. m.».
    - Solo deja escribir números válidos: de 1 a 12 o de 0 a 23 según el formato, y de 0 a 59 (`isAllowedFieldText`; en 24 h, el 5 de «25» no entra). Un 0 en 12 h es el principio de «01» y todavía no cambia el sticker. En 12 h, la hora sigue en la mañana o la tarde que tenía.
    - Lo escrito se queda en el campo mientras se escribe («9» no pasa a «09» a medio escribir). Al salir del campo, vuelve lo que muestra el sticker; vacío, el último número.
    - Lo escrito seguido en la hora, los minutos o la fecha es un solo paso del historial (`TIME_DATE_FIELD_MERGE_KEY`).
    - Los campos usan 16 px: con menos, Safari de iOS amplía la página al escribir. En un escritorio estrecho, «Ahora» baja a la línea de abajo.
  - **«Fecha»** (`DateField`, con el campo `DateInput`, que usa también el panel [«Marco»](marcos.md#el-panel-marco)): el calendario del propio navegador (`input type="date"`), de 1900 a 2100, y «Hoy». Mientras se escribe el año a mano, el navegador manda fechas como «0002-03-07»: el sticker solo cambia con una fecha de ese rango (`dateFromInput`). En iOS, Safari le da su propio aspecto: un ancho mínimo (el de la fecha más larga), el relleno sumado al 100 % y el texto centrado, así que no se ajustaba al panel. Sin ese aspecto (`appearance: none`) respeta las medidas del CSS, como en Android y el escritorio, y tocarlo sigue abriendo la rueda de fechas.
  - **«Formato»** (12 h | 24 h) y **«Movimiento»** (Quieto | Animado), solo en la hora.
  - **«Color»** (`StickerColorPicker`): los tres colores del diseño, un círculo cada uno, con su nombre para el lector de pantalla (`TIME_COLOR_NAMES`, `DATE_COLOR_NAMES`).
  - **«Diseño»** (`StickerDesignPicker`): los 8 diseños en una rejilla de 4 × 2 (`ToggleGroup` de Radix: las flechas pasan de uno a otro). Cada card (`TimeDateThumbnail`) es el sticker con ese diseño, su primer color, quieto y con la hora o la fecha del que se edita.
- **Al cambiar el diseño, la hora o la fecha, el centro del sticker queda en su sitio** (`editTimeDate`, con `cornerKeepingCenter`): cada diseño mide distinto, y una hora o una fecha más larga, también. El giro es alrededor de la esquina, así que con el sticker girado la esquina se mueve en diagonal.
- **Con el panel abierto**, el sticker del lienzo se queda quieto, como todo con un panel abierto; se mueve la vista previa. En el móvil, el documento se ajusta encima de la hoja (`useSheetInset`).
- **Su barra** (`ElementActions`): «Editar la hora» o «Editar la fecha» (lápiz, `TimeDateEditButton`), «Traer al frente», «Enviar atrás», «Duplicar» y «Eliminar». No se voltea: el texto saldría al revés. El panel se abre con el lápiz.
- **Tocarlo ya seleccionado** pasa al siguiente diseño, en el orden del panel (`changeStickerLook`, en `editor/stage`), sin mover su centro y también con el panel abierto. Conserva la posición del color (el primero, el segundo o el tercero), que en cada diseño es otro.

## Los diseños (`editor/elements/timeDate/`)

- **Hora:** Grande, Píldora, Agujas, Volteo, Despertador, Neón, Tarjeta y Píxel. **Fecha:** Calendario, Mes, Semana, Sello, Cámara, Elegante, Píldora y Etiqueta. Las medidas y los colores son los del boceto aprobado (`timeDateTones.ts`).
- **`drawTimeSticker.ts` y `drawDateSticker.ts`:** un pintor por diseño (`TIME_PAINTERS`, `DATE_PAINTERS`), con su medida (`size`) y su dibujo (`draw`). Trabajan en las unidades del boceto, con el origen en el centro de la caja.
- **`drawTimeDate.ts`:** `timeDateBox` mide la caja del sticker (sin la escala) y `drawTimeDate` lo dibuja. Varios diseños miden lo que su texto (Píldora, Grande, Neón, Elegante, Etiqueta, Píxel, Cámara) y Mes, lo que sus semanas (de 4 a 6 filas). Sin canvas (en los tests de jsdom), la caja es el cuadrado de 200.
- **`stickerCanvas.ts`:** el texto se dibuja a 10 veces su tamaño con el contexto encogido (`TEXT_SCALE`), para que el navegador no redondee las letras pequeñas; se coloca en su línea como en CSS (`fontBoundingBoxAscent`), y el espaciado se dibuja letra a letra. Las sombras pasan a píxeles del dispositivo con la escala del contexto. Los iconos son los de lucide, con `Path2D`.
- **`sevenSegment.ts`:** los dígitos de siete segmentos de Despertador y Cámara. En Despertador, los segmentos apagados se ven un poco, como en uno de verdad.
- **`inkTexture.ts`:** la tinta gastada de Sello, un patrón de ruido que se repite (siempre el mismo, con semilla), en unidades del sticker: sale igual a cualquier resolución. El texto de alrededor la lleva menos gastada (`STAMP_RING_EXTRA_OPACITY`) y es algo más grande que en el boceto (8 en vez de 7): sus líneas son tan finas como los huecos, y no se leía.
- **`stickerRaster.ts`:** Sello, guardado ya pintado para copiarlo en cada repintado de su capa. Arrastrarlo iba a tirones en el móvil del dueño: son unas 45 letras sueltas con la textura de la tinta, y se pintaban en cada paso. Medido en Edge, a 4 píxeles por unidad: 1,19 ms por pintado (los demás diseños, de 0,03 a 0,40) y 0,03 ms copiándolo. También lo usan los [marcos de foto](marcos.md), que piden más margen para su sombra (`bleed`).
  - La copia lleva el giro y la escala de la pantalla y se coloca en píxeles enteros: se ve igual que pintándolo.
  - **Al cambiar de tamaño, de giro o de zoom** se estira la que hay, y sale nítido 120 ms después de parar (o antes, si se estira más de 1,5 veces).
  - **Muy ampliado,** si ocuparía más píxeles que el lienzo, se pinta directo, para no gastar memoria. La miniatura del guardado también.
- **`timeDateFormat.ts`:** los textos (12 h sin cero delante y 24 h con él, «a. m.» y «p. m.», el saludo de Tarjeta, los nombres de los días y los meses con `Intl` en español), la cuadrícula del mes y la semana desde el lunes.
- **`timeDateMotion.ts`:** lo que se mueve en una hora Animado, todo a partir del segundo y sin estado: los dos puntos parpadean una vez por segundo (también en Tarjeta); Grande, además, «respira» (crece un 3 % y vuelve cada 2 s, desde su centro y sin cambiar su caja); el tubo de Neón se apaga de golpe, dos veces rápido y una con un tartamudeo (ciclo de 3 s): pierde todo el brillo y queda el vidrio pálido (con transparencia en cada capa de brillo no se notaba, porque las 5 capas juntas seguían casi igual de brillantes); el segundero de Agujas da una vuelta por minuto; el sol de Tarjeta gira (8 s por vuelta) y su luna se apaga hasta el 25 % y vuelve mientras se mece (6 s). En Grande, Neón y Tarjeta, el movimiento del boceto apenas se notaba, y el dueño pidió reforzarlo. Quieto muestra un momento fijo.
- **`timeDateFonts.ts`:** las fuentes de cada tipo: Rubik en casi todos, Comfortaa en Neón y Press Start 2P en Píxel; Dancing Script y Cinzel en Elegante, y Source Code Pro en Etiqueta.

## Modelo, store y lienzo

- **`TimeElement`** (`whatTask: "time"`): `design`, `color` (0, 1 o 2), `hour` (de 0 a 23), `minute`, `isTwelveHour` e `isAnimated`. **`DateElement`** (`whatTask: "date"`): `design`, `color`, `year`, `month` (de 1 a 12) y `day`.
- **El store:** `addTime` y `addDate` (añaden uno más, encima de los demás y seleccionado), `startTimeDateEditing`, `stopTimeDateEditing` y `editingTimeDateId`. Los cambios van por `editElement`. `duplicateElement` los duplica. Si deshacer quita el que se edita, el panel se cierra.
- **En el lienzo** (`TimeDateNode`): un `Shape` de Konva con `timeDateNodeConfig`. Si es una hora Animado, se suscribe al tiempo de las animaciones (`onAnimationTick`; en un video, el del video) y solo repinta la capa cuando cambia lo que se ve. No se ve hasta tener sus fuentes (`useTimeDateFonts`).
- **`selectHasAnimatedElements`** cuenta la hora Animado: deja exportar como video.

## Al exportar (`features/export`)

- **`createElementsRenderer`** los pinta con el mismo `timeDateNodeConfig`, con sus fuentes ya cargadas (sus cajas se miden con el texto), a la resolución de salida.
- **Una hora Animado** se pinta en el segundo de cada fotograma y deja elegir entre imagen y video. **Quieta**, y la fecha, se pintan igual en todos.

## Tests

- `timeDateFormat.test.ts`: 12 h y 24 h, medianoche y mediodía, los dígitos de Despertador, los saludos, las agujas, la cuadrícula del mes y la semana entre dos meses.
- `timeDateMotion.test.ts`: el parpadeo, el segundero y la clave que solo cambia con lo que se ve.
- `editTimeDate.test.ts` (`editor/stage`): el centro queda en su sitio al cambiar la caja, también girado.
- `changeStickerLook.test.ts` (`editor/stage`): tocar la hora recorre sus 8 diseños sin mover el centro; la fecha, el clima y la notificación.
- `stickerRaster.test.ts`: al mover Sello solo se copia, al cambiar de tamaño acaba nítido, y cuándo se pinta sin copia.
- `timeDateFields.test.ts`: lo que se puede escribir en la hora, los minutos y la fecha.
- `editorStore.test.ts` («hora y fecha»): añadirlos, varios y duplicados, el panel al deshacer y que la hora Animado deja exportar como video.
- `e2e/time-date.spec.ts`: la hora escrita a mano, 12 h y 24 h, «Ahora», la fecha y «Hoy», y la imagen exportada con los dos.
- Los que faltan están en `TESTS-PENDIENTES.md` («Los paneles «Hora» y «Fecha»» y «La hora y la fecha en la exportación»).
