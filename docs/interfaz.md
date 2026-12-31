# Interfaz

[← Volver al README](../README.md)

## Inicio y avisos

- **Pantalla de inicio** (`features/home/components/HomeScreen.tsx`):
  - junto a la descripción, un **aviso** (icono de advertencia con `InfoTooltip`): en algunos teléfonos no se puede exportar como video, con los dos motivos posibles explicados para el usuario (el codificador del teléfono no admite ese tamaño, ver `encodeFrames`, o el navegador no tiene WebCodecs) y qué probar (otro navegador, un ordenador o exportar como imagen). El texto del error vive en `lib/messages.ts`, para que el aviso y el error digan lo mismo;
  - el **aviso de novedades**, solo después de actualizar la app (ver [Novedades](#novedades));
  - **Seguir editando**, si hay un documento abierto o un dibujo guardado de otra visita (ver [Guardado automático](guardado-automatico.md)): el botón principal, en azul y con una miniatura. Mientras sale, «Abrir una foto» no es azul;
  - **Abrir una foto**, con el botón, arrastrándola a la ventana o pegándola;
  - **Agregar video**, con el botón (ver [Video](video.md));
  - **Lienzo en blanco** en tres tamaños: Pantalla, Historia 1080×1920 y Horizontal 1920×1080.
  - **Lienzos por red social**, una sección cada una (`home/constants/canvasPresets.ts`): Instagram, Facebook, WhatsApp, Telegram, X y YouTube. Cada título lleva el logo de la red (`home/constants/networkIcons.ts`: trazados de simple-icons, licencia CC0, sin instalar nada). Ningún tamaño se repite en el inicio (un test lo vigila): las historias y el estado usan «Historia».
  - al final, **Novedades** y **¿Me regalas un café?**, un enlace a Ko-fi que se abre en otra pestaña y que también está en el menú ⋮ del editor. Está oculto mientras `KOFI_URL` (`src/lib/site.ts`) sea `null`.
- **Empezar otro documento** borra el actual y su historial (`newDocument` / `loadPhoto`). Si tenía algo (un dibujo, una foto, un video, un fondo o pasos por deshacer o rehacer), o si hay un dibujo guardado de otra visita, un diálogo pregunta antes: deja seguir con él o descartarlo, y Escape lo cierra sin hacer nada.
- **Soltar un archivo** sobre la app nunca hace que el navegador lo abra (y se salga del editor).
- **Avisos** (`components/ui/Toast`, Radix Toast):
  - `toast.success(…)` y `toast.error(…)` desde cualquier parte;
  - se usan al descargar la imagen y cuando falla exportar o abrir una imagen o un video.
- **Diálogos globales:** los que se abren desde varios sitios (exportar, la lista de atajos y las novedades) viven en `app/uiStore.ts`.

## Novedades

Cuenta a los usuarios qué cambió en la app (`features/release-notes`). Todo va dentro de la app: funciona sin conexión y sin servidor.

- **La lista** (`constants/releaseNotes.ts`) se abre desde el aviso, el botón **Novedades** del final del inicio y el menú ⋮ del editor. Va con su diálogo en un archivo de JavaScript aparte, que solo se descarga al abrirla. El fondo de cada cambio dice su tipo («Nuevo», «Mejora» o «Corrección»), y la leyenda junto al título, qué color es cada uno. Como el color solo no basta, el lector de pantalla oye el tipo antes del texto.
- **El aviso** del inicio (`constants/announcement.ts`) sale una vez por cada novedad anunciada y desaparece al abrirlo o cerrarlo. En la primera visita no sale. En `localStorage` se guarda un solo valor, la fecha de la última vista.

**Para añadir una novedad:**

1. Ponla en la primera entrada de `RELEASE_NOTES`, que reúne todo lo de la próxima publicación. Si esa entrada ya está en `main`, crea otra encima. Va escrita para quien usa la app («Los videos que tardan en cargar ya no dan error»), no para quien la programa. Dice qué cambia y para qué sirve, y dónde está, con los nombres que se ven en la app («Fondo → Degradado»). El texto va en trozos: un control que lleva icono en el editor se escribe como `{ icon, name }`, y el icono sale junto a su nombre.
2. Si la lista pasa de 10 (`MAX_RELEASE_NOTES`), quita la más antigua: un test lo vigila.
3. Solo si merece un aviso, pon la fecha de su entrada y un resumen corto en `ANNOUNCEMENT`. Si no, la novedad queda en la lista y no se avisa.
4. La fecha es la del día en que se publica (`dev` pasa a `main`), no la del día en que se programó: es cuando le llega al usuario. Antes de publicar, corrígela en la entrada y, si se anuncia, también en `ANNOUNCEMENT`.

**Para ver el aviso en desarrollo:** en la consola, `localStorage.setItem("editor:novedad-vista", "")` y recarga.

## El menú «Insertar»

El + de la cabecera (`InsertMenu`, en `features/images`) abre una rejilla con lo que se puede insertar: Archivos, Clima, Audio, Marco, Notificación, Hora y Fecha. Es una hoja inferior en el móvil y un diálogo en el centro en escritorio (`Panel` con `isCentered`).

- **Lo que hace cada opción** lo da `EditorShell` en `options`. La que no se pasa no sale: en un video no hay audio, y Clima ocupa también su sitio. Una con `disabled` sale atenuada.
- **El diseño lo elige el usuario:** Mosaico (el de entrada), Cómic, Recortes o Plastilina. El botón «Cambiar diseño», en la cabecera, pasa al siguiente, y el elegido se recuerda en `localStorage` (`editor:diseno-insertar`). Las opciones están siempre en el mismo sitio; solo cambia cómo se ven.
- **Añadir un diseño:** un componente para la opción (como `MosaicTile` o `ScrapbookTile`), su tabla en `constants/` (colores e imágenes de cada opción; con `Record`, TypeScript avisa si falta una) y su línea en `INSERT_THEMES`. Si la rejilla lleva otra separación u otras esquinas, en `InsertGrid.module.css` con su `data-theme`. Sin fondo propio: el del panel, que es oscuro como la app. Su alto es fijo, el mismo en todos.
- **Las imágenes** son WebP pequeños, al doble del tamaño al que se ven: de 85 a 110 kB cada diseño. Al abrir el editor se descargan las del diseño elegido, y al abrir el menú, las del siguiente, para que cambiar no enseñe la rejilla a medias (`useInsertTheme`). El service worker las guarda en su propia caché (`stickers-insertar`, por el nombre `insert-*.webp`). Llevan `?no-inline` para que las de menos de 4 kB no acaben dentro del JavaScript.
  - Las del Mosaico son los stickers de la propia app, pintados con su mismo código. En Recortes son esos mismos stickers, con el borde blanco de una pegatina. Las del Cómic y Plastilina son dibujos propios. La de Marco es siempre la misma foto en tres marcos distintos: con tres iguales parecía una tira de fotos.
  - En los diseños con letra propia, los nombres son imágenes (`TileName`), para no descargar una fuente entera por siete palabras: Bangers en el Cómic (licencia OFL; la app no la trae), Caveat en Recortes y Rubik en Plastilina. El lector de pantalla lee su `alt`.
  - Si no cargan (sin conexión y sin haberlas guardado), quedan los colores y los nombres, escritos con la letra de la app.
- **Al elegir una opción,** el menú se cierra y el foco vuelve a + antes de abrir lo siguiente, en el mismo toque: el selector de archivos y el sonido en iOS lo piden.

## Interfaz (Radix UI)

Las piezas interactivas de `components/ui` se apoyan en [Radix UI](https://www.radix-ui.com/) (paquete `radix-ui`), que resuelve el foco, el teclado y el ARIA:

- **`Panel`**: en el móvil es una **hoja inferior modal**, de hasta el 90 % del alto (`--sheet-max-height`; con `isCompactSheet`, el 55 %, para ver el lienzo encima; con `glowColor`, lleva arriba un brillo de ese color que se apaga hacia abajo) (se cierra con ✕, Escape, tocando fuera o deslizándola hacia abajo); en escritorio (≥ 900 px) es un **panel lateral no modal**: el lienzo sigue a la vista y se puede dibujar o elegir otro texto con él abierto. En escritorio solo hay uno abierto a la vez, porque todos van en el mismo sitio: abrir otro cierra el anterior (`useOnlyOpenPanel`). Con el panel de un sticker abierto (notificación, clima, hora, fecha o Audio, que es el de la tarjeta de la canción), elegir otro en el lienzo abre el suyo (`selectElement` y `duplicateElement`, en el store); con uno sin panel, como una imagen, sigue el que estaba. Con `isCentered`, en escritorio es un diálogo modal en el centro, que no cierra el panel lateral abierto (el menú «Insertar»). Al cerrarse, el foco vuelve al botón que lo abrió (`useReturnFocus`).
- **`Dialog`** y **`ConfirmDialog`** (exportar, borrar el dibujo), **`Menu`** (⋮; con `notice` lleva encima un aviso ámbar en su propia caja; una opción con `isChecked` se activa y se desactiva, y sus `details` salen debajo, como los tamaños de la cuadrícula, que son `MenuSegments`; no es modal, para que una opción pueda abrir un diálogo, así que lleva debajo una capa invisible, `OverlayBackdrop`, que se queda con el toque de fuera: solo cierra el menú, sin dibujar en el lienzo ni pulsar otro botón; la llevan también los globos de color, y el de una parada deja un hueco sobre ella para poder arrastrarla con el globo abierto). En los globos de `ColorPopover` la capa se ve (`isDimmed`): oscurece un poco, como el fondo de las hojas del móvil (`--color-overlay-light`), para que el globo destaque sobre el panel; el hueco, con las esquinas redondeadas, deja sin oscurecer el elemento que se edita (el botón de `ColorField`, la parada, la muestra). Al arrastrar un ajuste que se ve en el lienzo (`setAdjusting`), se aparta como el fondo de las hojas. La capa lleva `pointer-events: auto`: con una hoja modal abierta (el móvil), Radix pone `none` en el body, y la capa, que cuelga de él, dejaría pasar el toque a lo de detrás (p. ej. una casilla del panel), **`ChoiceMenu`** (un menú para elegir una opción entre varias, con la elegida marcada: la figura del pincel Formas), **`Segmented`** (opciones excluyentes: un grupo de radio que se recorre con flechas; una opción con `isApart` va fuera del fondo gris, a su derecha, como + junto a «Dibujar | Texto», pero en el mismo grupo; entonces todo va en una cápsula con el fondo y el borde de las barras, como el centro de la cabecera; con `trailing` siguen, sobre el mismo fondo, botones que no se eligen, `SegmentedButton`, como «Fondo» junto a «Texto»), **`ResponsivePopover`** (un botón que abre un globo en escritorio y una hoja inferior en el móvil) y **`ColorControl`** (`ColorButton` que abre un `ColorPicker`, con campo hex, en un `ResponsivePopover`), **`ColorPopover`** (el selector en un globo que apunta a un elemento que ya existe, igual en escritorio y en el móvil: dentro de una hoja, otra hoja taparía lo que se edita) y **`ColorField`** (una muestra redonda con su nombre, dentro de un panel, con el color sobre cuadros para que se vea su transparencia (`--checker-image` y `--checker-base`, en `tokens.css`), que abre su selector en un `ColorPopover`: los colores de «Fuente y estilo» y el de la parada del degradado del texto).
- **`Dialog` y el teclado del móvil:** el diálogo se centra en la parte de la ventana que se ve (`useFitVisibleArea`, con `visualViewport`), así que al escribir sube encima del teclado; si ahí no cabe entero, se desplaza por dentro y el campo queda a la vista. Safari no lo resuelve solo: no encoge la página, y mueve la vista para enseñar el campo una sola vez, a veces antes de que el teclado llegue a su altura final ([`_zoomToFocusRect`, en WebKit](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm)). La opción de encoger la página con el teclado (`interactive-widget`) no sirve: Safari aún no la tiene, y movería también las barras del editor.
- **`SwitchRow`**: un interruptor (`Switch` de Radix) con su etiqueta y, si hace falta, una línea de ayuda debajo; tocar la etiqueta también lo cambia. Lo usan «Empieza cargando» y «Color de fondo» de la notificación.
- **Añadir algo a un globo de color** (una casilla, un botón, un texto de ayuda): se pasa en `header` (arriba) o `footer` (abajo) de `ColorPicker`, con la misma separación que sus partes. `ColorControl`, `ColorPopover` y `ColorField` le pasan todas las props del selector, así que llega desde cualquiera de ellos. El selector no sabe qué es: lo decide la feature (mejor con los componentes de `components/ui`, como `Checkbox`). No se añaden al selector props con nombre de una feature (p. ej. `showBoxToggle`). `hasHexInput={false}` oculta el campo «Hex».
- **Iconos en los títulos:** `Panel` y `Dialog` aceptan `icon`, el del botón o la opción de menú que los abre (Fondo, Pinceles con el pincel activo, Exportar, Atajos de teclado, ¿Qué puedo insertar?). Es solo visual: el nombre accesible sigue siendo el título. Los que se abren desde un botón sin icono (el color) y las confirmaciones no llevan. «Fuente y estilo» tampoco, aunque ahora lo abre un engranaje. En la lista de atajos, cada atajo lleva también el icono de su botón o, si no tiene, uno de lucide que lo explique.
- **`Tooltip`**: solo con ratón o teclado, con el atajo de cada botón. No aparece cuando un panel devuelve el foco a su botón.
- Con un video: **`Slider`** de Radix en la barra de tiempo y **`ProgressBar`** (Radix Progress) en el avance de la exportación.
- Los atajos de teclado no actúan sobre la selección (Supr, Escape) si el foco está dentro de un panel o un menú.

## Estilos

- **La sombra de las barras:** detrás de la cabecera y de la barra inferior, un degradado oscuro (`--bars-shade`, en `tokens.css`) las separa del lienzo. Va en el `::before` de cada una: no recibe el puntero y se oculta con ellas. La de abajo no pasa del pie, porque los botones de la vista, justo encima, no la llevan.
- Los valores de diseño (colores, espaciado, radios, z-index) viven en `src/styles/tokens.css` y se usan con `var(--…)`.
- Todo el CSS son **CSS Modules** (`*.module.css`) y tokens; no hay CSS en JS.
- Iconos de **lucide-react** (cada uno se importa por separado). Si falta uno, se crea con `createLucideIcon` y el mismo trazo (ver `features/drawing/constants/brushIcons.ts`).
- Para botones usa `Button` o `IconButton` de `components/ui/Button`: son `<button>` reales, accesibles con teclado. `IconButton` exige `aria-label` y acepta `shortcut` para su tooltip, y `size`: `md` (por defecto, 45 px, cómodo para tocar) o `sm` (32 px, para barras compactas).
- Para valores numéricos usa `Slider` (Radix, con etiqueta y valor y el aspecto de siempre: pista de 6 px y pulgar blanco) y, en el borde del lienzo, `VerticalSlider` (barra al estilo de iOS, sin pulgar visible).
