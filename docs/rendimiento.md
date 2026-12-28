# Rendimiento y PWA

[← Volver al README](../README.md)

## Rendimiento

- **El editor se carga bajo demanda** (`src/app/EditorShell.tsx`).
  - **Qué lleva:** todo lo que usa Konva (y el reconciliador de react-konva), en su propio archivo.
  - **El inicio** solo descarga el JS principal (~130 kB gzip; el motor de pinceles va con el editor) y, cuando el navegador está libre, **precarga el editor** en segundo plano.
  - **Con una red lenta**, si se entra antes de que llegue, se ve "Cargando el editor" un momento.
- **Caché:** los archivos de `/assets` llevan hash y se sirven con caché de un año (`public/_headers`).
- **Medido en Edge** con el build de producción y la red limitada a 150 ms / 1,6 Mbps:

  |                      | Antes (un solo JS) | Después |
  | -------------------- | ------------------ | ------- |
  | JS del inicio (gzip) | 240 KB             | 118 KB  |
  | Primer pintado (FCP) | 1,95 s             | 1,30 s  |
  | Inicio usable        | 1,65 s             | 1,0 s   |

- **Dibujar** no tiene tareas largas ni con la CPU 4× más lenta (frames de ~7 ms, p95). El cuello de botella era la descarga, no la ejecución.
- **Con muchos elementos insertados** (fotos, GIFs y stickers, como en una historia de Instagram), lo que más cuesta son los **stickers Lottie**: se pintan en workers, fuera del hilo de la página. Las fotos (aunque sean de 12 MP) y los GIFs apenas cuentan. Lo medido está en [GIFs y stickers animados](gifs-y-stickers.md#stickers-animados-lottie).

## PWA (instalable y sin conexión)

- **Plugin:** `vite-plugin-pwa` (configuración en `vite.config.js`) genera el `manifest.webmanifest` y el service worker (`sw.js`, con Workbox). El navegador ofrece instalar la app con su icono (`public/pwa-*.png`, `maskable-512x512.png`, `favicon.svg`).
- **Sin conexión:**
  - toda la app (también el editor y el codificador de video, que se cargan aparte) queda en caché al instalarse el service worker, unos 2 MB (de ellos, unos 440 KB son el codificador de video, y unos 410 KB, las dos copias de lottie-web: la del worker de stickers y la de la página). Así también se puede exportar un video sin conexión;
  - las **fuentes** se guardan la primera vez que se usan, o al abrir el panel «Fuente y estilo», y desde ahí también funcionan sin conexión.
  - los **stickers del menú «Insertar»** se guardan al abrir el editor, los del diseño elegido, y al abrir el menú, los del siguiente (ver [Interfaz](interfaz.md#el-menú-insertar)).
- **Actualizaciones** (`features/update`): una versión nueva se descarga en segundo plano y se aplica **sin cerrar las pestañas**. Aplicarla recarga la página, así que:
  - si no hay nada que perder (inicio sin documento), la app se recarga sola con la versión nueva; si se está eligiendo una foto, espera a que termine;
  - si hay algo abierto, aparece **Actualizar**, flotando debajo del selector de modo; al pulsarlo se guarda el dibujo (`features/autosave`) y se recarga, y después «Seguir editando» lo abre. Solo pide confirmación si no se pudo guardar;
  - la app pregunta si hay versión nueva al abrirse, cada hora y al volver a su pestaña;
  - en el editor, **Buscar actualizaciones** (menú ⋮) pregunta en el momento y un aviso dice lo que encontró. Solo aparece con el service worker registrado (no en `npm run dev`).
  - después de actualizar, un aviso en el inicio cuenta lo nuevo (ver [Novedades](interfaz.md#novedades));
  - al final del menú ⋮ se ve la versión que se está usando: la fecha y la hora de su build (`__BUILD_TIME__`, que pone `vite.config.js`).
- **Licencias:** el build publica en `/licencias.txt` las de las fuentes y las bibliotecas que lleva la app (`scripts/licenses.js`), porque casi todas piden que su texto acompañe a lo que se distribuye. Las de las bibliotecas las recoge Vite (`build.license`); el script añade las fuentes y Workbox, que Vite no ve. Si una biblioteca nueva no trae el texto, el build falla y dice cuál. El service worker no la guarda para usarla sin conexión.
- **Hosting (Cloudflare; ver [Publicar en Cloudflare](#publicar-en-cloudflare)):**
  - hace falta **HTTPS** (en `localhost` funciona sin él); Cloudflare da el certificado, pero para que `http://` lleve a `https://` hay que activar _Always Use HTTPS_ en el dominio (_SSL/TLS → Edge Certificates_);
  - `sw.js` e `index.html` **no** deben tener caché larga, porque si no las versiones nuevas tardan en llegar. Cloudflare ya los sirve así por defecto (`max-age=0, must-revalidate`), por eso `public/_headers` solo cambia la caché de `/assets`;
  - en otro hosting la app funciona igual, pero hay que repetir la caché en su configuración e indicarle la carpeta `build/`.

## Publicar en Cloudflare

La app se publica en Cloudflare Workers como archivos estáticos, en https://lienzi.com.

- **En el repositorio:** `wrangler.jsonc` (el nombre del proyecto y la carpeta `build/`) y `public/_headers` (la caché de `/assets`, y que las versiones de prueba no salgan en los buscadores).
- **En el panel de Cloudflare** (_Settings → Build_), porque no se guarda en el repositorio:

  | Ajuste                | Valor                          |
  | --------------------- | ------------------------------ |
  | Nombre del Worker     | `lienzi`                       |
  | Rama de producción    | `main`                         |
  | Build command         | `npm run build`                |
  | Deploy command        | `npx wrangler@4.173.1 deploy`  |
  | Preview command       | `npx wrangler@4.173.1 preview` |
  | Enable Preview Builds | activado                       |

- **Dominio:** `lienzi.com` está conectado en _Domains_ para producción y para las versiones de prueba (_Production and Preview_). `www.lienzi.com` lleva a `lienzi.com` con una regla de _Rules_ y un registro DNS `www`.
- **Ramas:** `main` se publica en producción. Las demás, también `dev`, tienen su propia dirección de prueba, que los buscadores no muestran: la de `dev` es `dev.lienzi.com`. Los despliegues de cada una están en _Deployments_, eligiendo la rama en el selector _Production_ de arriba.
- **Wrangler** no está en `package.json`: solo se descarga durante el despliegue, con la versión fija de los comandos.
- **Al cambiar de dominio:**
  - cambia `SITE_URL` (`src/lib/site.ts`) solo cuando el dominio nuevo ya sirva la app;
  - la dirección antigua no puede redirigir `sw.js`: el navegador no acepta redirecciones al actualizar un service worker, y quien ya usaba la app seguiría con la versión guardada. Tiene que servir un `sw.js` que se desinstale solo y redirigir lo demás.
