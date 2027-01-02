# Tests e2e y CI

[← Volver al README](../README.md)

## Tests e2e

Los tests de `e2e/` usan la app como una persona, en un navegador real, con [Playwright](https://playwright.dev/) (configuración en `playwright.config.ts`).

- **Qué prueban:**
  - el inicio: los lienzos en blanco, abrir, soltar o pegar una foto y la confirmación antes de descartar;
  - el video: abrirlo y ver su primer fotograma, dibujar encima, la confirmación antes de descartarlo y el aviso si el archivo no se puede abrir;
  - su reproducción: que el lienzo sigue los fotogramas, pausar con el botón, con K y tocando el lienzo, que pasar a Dibujar lo pausa, la tira y sus miniaturas, silenciar y el desenfoque, que sigue al video;
  - recortar el video con las asas: que se para al final del trozo y que el MP4 lleva solo ese trozo;
  - exportar el video: que el MP4 se reproduce, su tamaño, su duración, su sonido y el dibujo en dos momentos distintos; en el móvil, también el paso "El video está listo";
  - el dibujo: el trazo, deshacer y rehacer, el slider de tamaño, el borrador, el resaltador sobre una foto y el zoom;
  - los pinceles: las figuras de Formas y su menú, y el Desenfoque sobre una foto y sobre la pintura (en pantalla y exportado);
  - los textos: escribir, editar, el degradado, moverlos, y duplicarlos y eliminarlos con la barra de debajo;
  - las imágenes: voltear una con la barra de debajo (en pantalla y exportada);
  - los GIFs: que uno insertado se mueve en el lienzo, y que un lienzo con un GIF se exporta como un MP4 de 15 s, o de 30 si se elige, en el que el GIF se mueve;
  - los stickers: que uno `.json` y uno `.tgs` insertados se mueven en el lienzo, y que un lienzo con un sticker se exporta como un MP4 de 15 s en el que el sticker se mueve;
  - el audio: que «Audio» abre el panel con el trozo en la parte más fuerte y las flechas lo cambian, la píldora, y que un lienzo con audio se exporta como un MP4 que dura lo que el trozo, con sonido; en un video, que suena con él, que se exporta mezclado y que las asas de su barra cambian cuándo suena (el WAV se genera en la página);
  - el fondo de color y de degradado, y arrastrar una mancha del degradado de manchas;
  - exportar: el nombre y el tamaño del PNG, y su contenido;
  - el menú «Insertar»: un doble toque pone un solo elemento, y el foco vuelve a su botón;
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
- **Si falla a ratos,** casi siempre el test va más rápido que la app con la máquina cargada. Para repetirlo: `npx playwright test <archivo> -g "<nombre>" --repeat-each=20`. Lo que ya ha pasado:
  - **un toque que se pierde:** mientras React prepara la transición de la barra de abajo, descarta los eventos. Se espera a la barra del modo nuevo (`waitForFooterToolbar`; `openNewText` ya lo hace);
  - **el color de un video sale vacío:** se lee con `readVideo` o `readEveryFrame`, que esperan a `requestVideoFrameCallback`; el evento `seeked` no basta;
  - **un elemento que se arrastra no está donde debe:** se busca por su nombre, no con `.last()` (al arrastrarlo cambia el orden), y se espera con `expect.poll`.
- **Si solo falla en la CI,** casi siempre es porque sus máquinas son distintas:
  - **no tienen tarjeta gráfica:** el WebGL se pinta en la CPU y todo va más lento. A un test largo con WebGL se le da más tiempo con `test.slow()`. Un gesto rápido del dedo no deja inercia: se desliza lo bastante para no contar con ella;
  - **la fuente del sistema es otra:** los textos miden distinto. Se cuentan los píxeles de toda la zona, no los de una sola fila;
  - **para imitarla en local,** en `use` de `playwright.config.ts`, sin subirlo: `launchOptions: { args: ["--disable-gpu", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }`.

## CI (GitHub Actions)

En cada PR y cada push a `dev` y `main`, GitHub ejecuta `.github/workflows/ci.yml` en sus servidores (Ubuntu). En la PR aparecen cinco comprobaciones con ✅ o ❌.

| Comprobación                             | Pasos                                                                                                                                                                                            | Para repetirlo en local                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| **Formato, lint, tipos, tests y tamaño** | `npm ci` → `npm run check` → build → presupuesto de tamaño                                                                                                                                       | `npm run check`, `npm run build && npm run size`                   |
| **Tests e2e (1/4)** a **(4/4)**          | Solo si la anterior pasa. Los e2e en el Edge del runner, con hasta 2 reintentos, repartidos en cuatro máquinas a la vez: las dos primeras hacen los de escritorio y las otras dos, los del móvil | `npm run test:e2e`, o una parte: `npx playwright test --shard=3/4` |

- **Si sale ❌:** en la PR, _Details_ lleva a la ejecución; se abre el paso en rojo para ver su salida. Después se repite el comando en local.
  - **Formato:** `npm run format` lo arregla.
  - **e2e:** el informe con capturas y trazas está en _Artifacts → informe-playwright-N_, con el número de la máquina que falló. Se descomprime y se abre con `npx playwright show-report <carpeta>/playwright-report`.
  - **Si al repetirlo pasa, era "flaky":** un fallo intermitente que conviene investigar.
- **Por qué en Linux:** distingue mayúsculas en los nombres de archivo y Windows no. Un import `./button` hacia `Button.tsx` funciona en Windows y falla aquí, como fallaría en muchos servidores.
- **Presupuesto de tamaño** (`scripts/check-bundle-size.js`):
  - mide con gzip el JS del **inicio** (lo que enlaza `build/index.html`), el del **video** (lo que solo se descarga para exportar un video, el de un video abierto o el de un lienzo con GIFs: el diálogo y el codificador, `VideoExportDialog-*` y `encodeVideo-*`), el de los **stickers** (lo que solo se descarga con el primer sticker: lottie-web y la lectura del archivo, `lottieSticker-*` y `lottieFile-*`) y el del **editor** (el resto);
  - falla si alguno pasa de su límite, que está en ese archivo. `npm run size` dice cuánto mide hoy cada uno (antes, `npm run build`);
  - si un cambio necesita más, se sube el límite en ese archivo, en la misma PR, explicando por qué.
- **Acciones fijadas por commit (SHA):** el comentario indica la versión (`# v7.0.1`). **Dependabot** (`.github/dependabot.yml`) abre una vez al mes una PR a `dev` para actualizarlas, solo con versiones de más de 14 días. Empieza a funcionar cuando el archivo llega a `main`.
- **Coste:** gratis en repos públicos. En privados, el plan gratuito incluye unos 2.000 minutos al mes, y cada ejecución gasta más de 20 (los minutos de todas las máquinas se suman). Un push nuevo a la misma PR cancela la ejecución anterior.
- **Opcional:** en GitHub, _Settings → Branches → Add branch ruleset_ (o _branch protection rule_) para `dev` y `main`, con _Require status checks to pass_. Así no se puede fusionar una PR en rojo.
