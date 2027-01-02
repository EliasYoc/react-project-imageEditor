# Lienzi

Editor de fotos y videos en el navegador: dibuja con pinceles, añade textos, imágenes, GIFs animados y stickers Lottie, pon un fondo de color, degradado o manchas (también encima de una foto), aplica filtros animados a una foto o a las letras de un texto y haz que los textos entren con una animación. Exporta como imagen o como video MP4, y se puede instalar como app que funciona sin conexión.

Producción: https://lienzi.com/

<img width="1264" alt="El editor en el ordenador: un lienzo en blanco con el selector «Dibujar | Texto» arriba y la barra de herramientas abajo" src="docs/captura-editor.png">

## Cómo levantar el proyecto

Necesitas **Node.js 24 LTS** (la versión está en `.nvmrc`) y **git**. No hace falta ningún archivo `.env`.

1. Clona el repositorio y entra en su carpeta:

   ```sh
   git clone https://github.com/EliasYoc/react-project-imageEditor.git
   cd react-project-imageEditor
   ```

2. Usa la versión de Node del proyecto. Con nvm-windows:

   ```sh
   nvm install 24
   nvm use 24
   ```

3. Instala las dependencias:

   ```sh
   npm install
   ```

4. Arranca el servidor de desarrollo y abre http://localhost:5173:

   ```sh
   npm run dev
   ```

   Para probarlo en el móvil, usa `npm run dev -- --host` y abre en el móvil la dirección «Network» que sale en la terminal (los dos en la misma red wifi).

5. Antes de abrir una PR, comprueba que todo pasa:

   ```sh
   npm run check
   ```

   Los tests e2e (`npm run test:e2e`) necesitan antes los navegadores de Playwright: `npx playwright install` (ver [Tests e2e](docs/tests-y-ci.md#tests-e2e)).

## Scripts

| Comando                 | Qué hace                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `npm install`           | Instala las dependencias                                                              |
| `npm run dev`           | Servidor de desarrollo en http://localhost:5173                                       |
| `npm run dev -- --host` | Igual, pero accesible desde el móvil en la misma red                                  |
| `npm run build`         | Build de producción en `build/` (la carpeta que se publica)                           |
| `npm run preview`       | Sirve el build de producción para probarlo                                            |
| `npm test`              | Tests con Vitest (modo watch; `npx vitest run` para una sola pasada)                  |
| `npm run lint`          | ESLint                                                                                |
| `npm run typecheck`     | Revisa los tipos de TypeScript                                                        |
| `npm run check`         | Formato + lint + tipos + tests (lo que debe pasar antes de abrir una PR)              |
| `npm run test:e2e`      | Tests de punta a punta con Playwright (ver [Tests e2e](docs/tests-y-ci.md#tests-e2e)) |
| `npm run test:e2e:ui`   | Igual, en la interfaz de Playwright: paso a paso y con capturas                       |
| `npm run size`          | Presupuesto de tamaño del JS (después de `npm run build`)                             |
| `npm run format`        | Formatea el código con Prettier                                                       |
| `npm run format:check`  | Solo comprueba el formato, sin cambiar nada (va dentro de `check`)                    |

## Estructura

```
src/
  app/          Shell de la app: inicio + editor (EditorShell, que se carga bajo demanda)
  editor/       Núcleo del editor
    model/      Tipos del documento (TypeScript)
    store/      Store de Zustand: la única fuente de verdad del documento y su historial
    engine/     Motor puro, sin React ni nodos de Konva: vista, raster con checkpoints, puntero
      brushes/  Motor de pinceles: tinta (perfect-freehand), sellos, desenfoque, estabilizador, presets
      fill/     Fondo: color, degradados, manchas (estáticas y animadas con WebGL) y grano
      filters/  Filtros de foto: un programa WebGL con una rama por filtro
      gooey/    Fondo líquido de los textos (WebGL)
      textFilters/  Filtros de las letras: un programa WebGL por filtro
      webgl/    Lo que comparten: compilar un programa y repartir varios dibujos en un canvas
      blur/     Fondo desenfocado de los textos (canvas 2D)
    elements/   Textos e imágenes: fuentes, configuración de nodos de Konva, imán, caché de imágenes, GIFs animados, stickers Lottie (stickerWorker/: los workers que los pintan)
      textAnimation/  Las animaciones de entrada de los textos
    stage/      Lienzo con Konva (react-konva): capas, elementos, editor de texto y entrada del puntero
      textEditor/  El editor de un texto mientras se escribe y su barra
  features/     Una carpeta por función: home, editor-header, drawing, text, images, backdrop, filters, export, shortcuts, update, release-notes, video, audio, notification, preview, weather, time-date, view, autosave.
                Dentro, el código va por tipo (components/, hooks/, utils/, constants/), solo con las
                subcarpetas que tienen algo; con varios componentes, cada uno va en su carpeta con su CSS; los tests
                de la función quedan en su raíz
  components/   ui/: primitivas accesibles (Button, Panel, Dialog, Menu, Segmented, ChoiceField, CardSection, AngleDial, GradientStopsBar, ColorField, ProgressBar, Accordion, ToggleSection, ToggleSectionGroup, Checkbox, Kbd, SliderBar, sliders, ColorControl, ColorButton, ColorPicker, ResponsivePopover, Tooltip…)
  styles/       tokens.css (colores, espacios, capas) y CSS global
  hooks/        Hooks genéricos, que no saben nada del editor (un hook por archivo)
  lib/          Utilidades puras (funciones que no son hooks)
  test/         Ayudas para los tests de Vitest (medir textos, fotos y videos de prueba)
e2e/            Tests de punta a punta (Playwright) y sus archivos de prueba (fixtures/)
docs/           Documentación por temas (ver abajo) e imágenes del README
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
- **Dónde va algo que usa el núcleo:** si el núcleo necesita una función, esa función no puede estar en `features/`. Va en `editor/` si es del editor, o en `lib/` (o `hooks/`, si es un hook) si es genérica. Por ejemplo, la caja de fondo por líneas (`lib/textLineBackground`) la dibuja `editor/elements/nodeConfig.ts`, así que está en `lib/`. Además, como solo depende de Konva, se puede llevar a otro proyecto. Lo mismo el dibujo y los tiempos de las notificaciones (`lib/canvasToast`), que no importan nada de la app.
- **`lib/` y `hooks/`** no importan nada de la app. La única excepción son algunos tipos del modelo (`editor/model/types`) en `lib/`.
- **El núcleo y `components/ui`** se usan entre sí en algún punto concreto (los colores del modelo, el aviso de que un panel está abierto). Ninguno de los dos importa features.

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
| Cuadrícula                   | G, o menú … → "Cuadrícula", donde también se elige su tamaño                          | Menú … → "Cuadrícula"                   |
| Pantalla completa            | Menú … → "Pantalla completa" (la del navegador; otra vez para salir, o Esc)           | Menú … (no en el Safari del iPhone)     |
| Deshacer / rehacer           | Ctrl/⌘ + Z / Ctrl/⌘ + Shift + Z (o Ctrl + Y)                                          | Botones de la cabecera                  |
| Agrandar y girar un elemento | Asas del marco de selección (modo Texto)                                              | Pellizcar el elemento ya seleccionado   |
| Editar un texto              | Doble clic, o clic en un texto ya seleccionado                                        | Tocar un texto ya seleccionado          |
| Diseño de un sticker         | Clic en uno ya seleccionado (en la notificación, Claro u Oscuro)                      | Tocar uno ya seleccionado (ídem)        |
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
| Reproducir / pausar          | En "Reproductor", clic en el lienzo; en cualquier sección, K                          | En "Reproductor", tocar el lienzo       |
| Ir a otro momento            | En "Reproductor", arrastrar las barras o la rueda; con el foco en la línea, flechas   | Deslizar las barras                     |
| Acercar o alejar las barras  | En "Reproductor", Ctrl/⌘ + rueda encima de ellas, o pellizcar en el trackpad          | Pellizcarlas con dos dedos              |
| Seleccionar una barra        | En "Reproductor", clic en ella o Enter; otro clic, uno fuera o Escape la suelta       | Tocarla; otra vez, o fuera, la suelta   |
| Recortar el video            | En "Reproductor", con su barra seleccionada, arrastrar las asas o usar las flechas    | Tocar su barra y arrastrar las asas     |
| Elegir cuándo suena el audio | En "Reproductor", las asas de su barra; mantenerla pulsada y arrastrar, qué parte     | Igual                                   |
| Tarjeta de la canción        | En "Reproductor", con la barra del audio seleccionada, el botón del disco             | Igual                                   |
| Volumen del video y su audio | En "Reproductor", el botón redondo de encima de las barras                            | Igual                                   |
| Deshacer / rehacer el video  | En "Reproductor", los botones al lado del volumen, o los mismos atajos del dibujo     | Botones al lado del volumen             |

El zoom funciona en todos los modos. En modo Texto, un dedo mueve el elemento y dos dedos hacen zoom. Al exportar desde el móvil se abre la hoja de "Compartir" del sistema. Con un video abierto, Exportar guarda el video en MP4 (ver [Video](docs/video.md)).

## Documentación

Cómo funciona cada parte, por dentro, en `docs/`:

| Tema                                                | Qué cuenta                                                                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| [Cómo funciona el lienzo](docs/lienzo.md)           | Coordenadas, trazos como vectores, deshacer, entrada del puntero, barra del elemento seleccionado                              |
| [Pinceles](docs/pinceles.md)                        | Motores de tinta y de sellos, presets, resaltador, Formas, Neón, Desenfoque                                                    |
| [Fondo y filtros de foto](docs/fondo-y-filtros.md)  | Color, degradados, manchas (también animadas) y los filtros WebGL                                                              |
| [Textos](docs/textos.md)                            | Fuentes, estilos, caja por líneas, fondo líquido, filtros, animaciones de entrada, diseños y color principal                   |
| [GIFs y stickers animados](docs/gifs-y-stickers.md) | GIFs y stickers Lottie, los workers que pintan los stickers y el tiempo de pintado                                             |
| [Video](docs/video.md)                              | Abrir, límites, reproducir, recortar, volumen y exportar a MP4                                                                 |
| [Audio](docs/audio.md)                              | Un audio en la foto, el lienzo o el video: el panel, el recortador, la escucha, la tarjeta de la canción y el video con sonido |
| [Notificaciones](docs/notificaciones.md)            | Avisos animados en el lienzo: el panel, una detrás de otra, el núcleo `lib/canvasToast` y el video exportado                   |
| [Clima](docs/clima.md)                              | El sticker de clima: la temperatura a mano, las 8 escenas WebGL, el panel y la exportación                                     |
| [Hora y fecha](docs/hora-fecha.md)                  | Los stickers de hora y fecha: 8 diseños cada uno, la hora a mano, el panel y la exportación                                    |
| [Marcos de foto](docs/marcos.md)                    | Una foto con marco: los 12 diseños, el recorte, el título y la fecha                                                           |
| [Guardado automático](docs/guardado-automatico.md)  | Qué se guarda en el navegador, cuándo, cómo se vuelve a abrir y qué hacer al cambiar el documento                              |
| [Interfaz](docs/interfaz.md)                        | Inicio y avisos, componentes de Radix UI, estilos y tokens                                                                     |
| [Rendimiento y PWA](docs/rendimiento.md)            | Carga bajo demanda, memoria, app instalable y sin conexión                                                                     |
| [Tests e2e y CI](docs/tests-y-ci.md)                | Playwright, fixtures y GitHub Actions                                                                                          |

Al cambiar una parte de la app, se actualiza su archivo de `docs/` en el mismo commit.

## Stack

React 19 · Vite · Konva (react-konva) · Zustand · TypeScript · Radix UI · lucide-react · react-colorful (selector de color) · perfect-freehand (trazos de tinta) · mediabunny (video) · lottie-web (stickers) · @dnd-kit (reordenar las manchas) · @fontsource (fuentes) · vite-plugin-pwa (app instalable) · CSS Modules · Vitest + Testing Library · Playwright · ESLint + Prettier
