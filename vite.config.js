import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import {
  LICENSES_FILE,
  VITE_LICENSES_FILE,
  licenses,
} from "./scripts/licenses.js";
import {
  SITE_DESCRIPTION,
  SITE_IMAGE_ALT,
  SITE_IMAGE_PATH,
  SITE_NAME,
  SITE_SHORT_NAME,
  SITE_TITLE,
  SITE_URL,
} from "./src/lib/site.ts";

// Los %SITE_…% de index.html: cada uno, con la constante del mismo nombre.
const SITE_PLACEHOLDERS = {
  SITE_NAME,
  SITE_TITLE,
  SITE_DESCRIPTION,
  SITE_URL,
  SITE_IMAGE_PATH,
  SITE_IMAGE_ALT,
};

const escapeHtml = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

// Rellena los %SITE_…% de index.html. Antes que el reemplazo de Vite (`pre`),
// que deja sin tocar los que no son variables de entorno. Un marcador que no
// está en la tabla rompe el build, en vez de quedarse escrito en la página.
const fillSitePlaceholders = () => ({
  name: "fill-site-placeholders",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      html.replace(/%(SITE_\w+)%/g, (_, key) => {
        if (!Object.hasOwn(SITE_PLACEHOLDERS, key)) {
          throw new Error(`index.html: %${key}% no está en vite.config.js`);
        }
        return escapeHtml(SITE_PLACEHOLDERS[key]);
      }),
  },
});

// Los archivos para los buscadores, con la dirección de la app. Google
// encuentra el sitemap desde robots.txt; la app es una sola página.
const SEARCH_ENGINE_FILES = {
  "robots.txt": `User-agent: *\nDisallow:\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
  "sitemap.xml": [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${SITE_URL}/</loc></url>`,
    "</urlset>",
    "",
  ].join("\n"),
};

const emitSearchEngineFiles = () => ({
  name: "emit-search-engine-files",
  apply: "build",
  generateBundle() {
    for (const [fileName, source] of Object.entries(SEARCH_ENGINE_FILES)) {
      this.emitFile({ type: "asset", fileName, source });
    }
  },
});

// Los index.ts que solo reexportan: el de cada feature
// (src/features/<feature>/index.ts) y el de cada componente de la interfaz
// (src/components/ui/<Componente>/index.ts).
const REEXPORT_INDEX = /\/src\/(features|components\/ui)\/[^/]+\/index\.ts$/;

// https://vite.dev/config/
export default defineConfig({
  define: {
    // La versión de la app que se ve en el menú ⋮ del editor: la fecha y la
    // hora del build (src/vite-env.d.ts).
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    licenses(),
    fillSitePlaceholders(),
    emitSearchEngineFiles(),
    // PWA: se puede instalar y funciona sin conexión.
    VitePWA({
      // La versión nueva se descarga en segundo plano y ESPERA a que la app le
      // pida tomar el control: src/features/update la aplica sola si recargar
      // no pierde nada (inicio sin documento) y, si no, muestra "Actualizar"
      // en la cabecera, que guarda el dibujo antes de recargar.
      registerType: "prompt",
      // El service worker lo registra la app (registerUpdates, con
      // virtual:pwa-register), no un script aparte.
      injectRegister: false,
      includeAssets: ["favicon.ico", "favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: SITE_NAME,
        short_name: SITE_SHORT_NAME,
        description: SITE_DESCRIPTION,
        lang: "es",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: "#111111",
        background_color: "#111111",
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          {
            src: "maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // La app entera (incluido el editor) queda en caché al instalarse el
        // service worker: después funciona sin conexión.
        globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
        // Las fuentes (17 familias, ~1,4 MB) no se precargan: cada una se
        // guarda la primera vez que se usa (o al abrir la lista de fuentes,
        // que las carga todas) y a partir de ahí también va sin conexión.
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: {
              cacheName: "fuentes",
              expiration: { maxEntries: 80 },
            },
          },
          // Los stickers del menú «Insertar» (`insert-*.webp`, ~70 kB cada
          // diseño): se guardan al abrir el editor los del diseño elegido. Con
          // su propia caché, no echan a los papeles de la de abajo. Caben
          // las 44 imágenes de los cuatro diseños.
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && /\/insert-[^/]+\.webp$/.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "stickers-insertar",
              expiration: { maxEntries: 60 },
            },
          },
          // Los papeles de los pinceles «Realistas» (~155 kB cada uno), igual:
          // se guardan la primera vez que se abre la biblioteca de pinceles.
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && url.pathname.endsWith(".webp"),
            handler: "CacheFirst",
            options: {
              cacheName: "papeles",
              expiration: { maxEntries: 10 },
            },
          },
        ],
        // Las rutas de la app sin conexión responden con index.html.
        navigateFallback: "/index.html",
        // Menos las licencias y los archivos de los buscadores: son archivos
        // de texto, no rutas de la app.
        navigateFallbackDenylist: [
          LICENSES_FILE,
          ...Object.keys(SEARCH_ENGINE_FILES),
        ].map((fileName) => new RegExp(`^/${fileName}$`)),
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    // Se publica desde "build/" (igual que con Create React App); la carpeta
    // se le indica a Cloudflare en wrangler.jsonc.
    outDir: "build",
    // Las de las bibliotecas; `licenses()` las junta con las de las fuentes.
    license: { fileName: VITE_LICENSES_FILE },
    rolldownOptions: {
      treeshake: {
        // Esos index.ts solo reexportan. Sin esto, importar algo pequeño de
        // una feature desde el inicio (p. ej. un atajo) arrastraría al bundle
        // del inicio todo lo demás que reexporta, aunque sea del editor (que
        // se carga aparte, bajo demanda). Con components/ui pasa igual:
        // InfoTooltip solo lo usa el editor, pero Tooltip está en el inicio.
        moduleSideEffects: (id) => !REEXPORT_INDEX.test(id),
      },
      output: {
        codeSplitting: {
          // mediabunny lo cargan bajo demanda el audio (lib/audio) y la
          // exportación de video: lo que comparten iría a un trozo con un
          // nombre cualquiera. Con nombre fijo, check-bundle-size.js lo cuenta
          // en Video y no en Editor.
          groups: [{ name: "mediabunny", test: /node_modules[\\/]mediabunny/ }],
        },
      },
    },
  },
  test: {
    // Solo los tests unitarios: los e2e (carpeta e2e/) son de Playwright.
    include: ["src/**/*.test.{js,jsx,ts,tsx}"],
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/setupTests.ts",
  },
});
