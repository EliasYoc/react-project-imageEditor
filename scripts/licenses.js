import { readFileSync } from "node:fs";

/** El archivo, en la raíz de la web publicada. */
export const LICENSES_FILE = "licencias.txt";

/**
 * Donde Vite deja las licencias de las bibliotecas que acaban en el build
 * (`build.license` en vite.config.js). Este plugin las pasa a `LICENSES_FILE`
 * y lo quita: no se publica.
 */
export const VITE_LICENSES_FILE = "licencias.json";

/**
 * El autor de las fuentes cuyo archivo LICENSE no lo dice (la licencia Apache
 * va sin él) o lo dice mal (el de Source Code Pro pone «Google Inc.»). Sale
 * de los datos que lleva dentro la propia fuente.
 */
const FONT_COPYRIGHT_NOTICES = {
  "@fontsource/permanent-marker":
    "Copyright (c) 2010 by Font Diner, Inc. All rights reserved.",
  "@fontsource/special-elite":
    "Copyright (c) 2010 by Brian J. Bonislawsky DBA Astigmatic (AOETI). All rights reserved.",
  "@fontsource-variable/source-code-pro":
    "© 2023 Adobe (http://www.adobe.com/), with Reserved Font Name ‘Source’",
};

/**
 * Van en el service worker, que se crea aparte (vite-plugin-pwa): Vite no los
 * ve.
 */
const SERVICE_WORKER_PACKAGES = [
  "workbox-core",
  "workbox-expiration",
  "workbox-precaching",
  "workbox-routing",
  "workbox-strategies",
];

/**
 * Paquetes que no traen el texto de su licencia, y otro del mismo autor y con
 * la misma licencia que sí lo trae.
 */
const SAME_LICENSE_AS = {
  "react-remove-scroll-bar": "react-remove-scroll",
};

/**
 * Lo que no viene de npm y va dentro de la app: no se añade solo. Las
 * texturas CC0 no obligan a citarlas, pero se dice de dónde salen.
 */
const TEXTURE_NOTICES = [
  {
    title:
      "Textura: el papel de Grafito (src/editor/engine/brushes/papers/graphite-paper.webp)",
    text: `Sale del relieve de «Paper001», de ambientCG (https://ambientcg.com/view?id=Paper001), publicado con la licencia Creative Commons CC0 1.0 Universal (dominio público): https://creativecommons.org/publicdomain/zero/1.0/

Para esta aplicación se recortó, se hizo repetible sin costuras y se ecualizó (scripts/prepare-paper.js).`,
  },
  {
    title:
      "Textura: el papel de Acuarela (src/editor/engine/brushes/papers/watercolor-paper.webp)",
    text: `Sale de la foto «Watercolor Paper», de Public Domain Pictures (https://www.publicdomainpictures.net/en/view-image.php?image=72029), publicada con la licencia Creative Commons CC0 1.0 Universal (dominio público): https://creativecommons.org/publicdomain/zero/1.0/

Para esta aplicación se usó su brillo como relieve, se redujo, se hizo repetible sin costuras y se ecualizó (scripts/prepare-paper.js).`,
  },
];

const INTRODUCTION = `Licencias de las fuentes, las bibliotecas de código y las texturas de esta aplicación.

Las fuentes y las bibliotecas se incluyen sin modificar. Cada una conserva su autor y su licencia.`;

const SEPARATOR = "=".repeat(78);

const readProjectFile = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const readPackageJson = (name) =>
  JSON.parse(readProjectFile(`node_modules/${name}/package.json`));

// Si falta el LICENSE, el build falla: no se publica sin él.
const readLicense = (name) =>
  readProjectFile(`node_modules/${name}/LICENSE`).trim();

const section = (title, text) =>
  [SEPARATOR, title, SEPARATOR, "", text].join("\n");

const describeFonts = () =>
  Object.keys(JSON.parse(readProjectFile("package.json")).dependencies)
    .filter((name) => name.startsWith("@fontsource"))
    .map((name) =>
      section(
        `Fuente: ${name.split("/")[1]}`,
        [FONT_COPYRIGHT_NOTICES[name], readLicense(name)]
          .filter(Boolean)
          .join("\n\n")
      )
    );

const serviceWorkerLibraries = () =>
  SERVICE_WORKER_PACKAGES.map((name) => ({
    name,
    version: readPackageJson(name).version,
    text: readLicense(name),
  }));

/**
 * El nombre de la biblioteca y dónde está su código: lo pide la licencia MPL
 * (la de mediabunny).
 */
const libraryTitle = ({ name, version }) =>
  `${name} ${version} (https://www.npmjs.com/package/${name}/v/${version})`;

/** Las que tienen la misma licencia, palabra por palabra, van juntas. */
const describeLibraries = (libraries) => {
  const titlesByText = new Map();
  for (const library of libraries) {
    const text = library.text ?? readLicense(SAME_LICENSE_AS[library.name]);
    const titles = titlesByText.get(text) ?? [];
    titlesByText.set(text, [...titles, libraryTitle(library)]);
  }
  return [...titlesByText].map(([text, titles]) =>
    section(titles.join("\n"), text)
  );
};

const describeTextures = () =>
  TEXTURE_NOTICES.map(({ title, text }) => section(title, text));

/** Comprueba que toda biblioteca sin texto esté en `SAME_LICENSE_AS`. */
const assertLicensesAreKnown = (libraries) => {
  const unknown = libraries.filter(
    ({ name, text }) => !text && !SAME_LICENSE_AS[name]
  );
  if (unknown.length === 0) return;
  throw new Error(
    `Sin el texto de su licencia: ${unknown.map(({ name }) => name).join(", ")}. ` +
      "Añádelas a SAME_LICENSE_AS en scripts/licenses.js."
  );
};

/**
 * Plugin de Vite que publica las licencias de las fuentes y las bibliotecas
 * junto a la app: casi todas piden que su texto acompañe a lo que se
 * distribuye. Se genera en cada build con lo que haya instalado.
 */
export const licenses = () => ({
  name: "licenses",
  apply: "build",
  generateBundle: {
    // Después del plugin de Vite, que crea `VITE_LICENSES_FILE`.
    order: "post",
    handler(_, bundle) {
      const libraries = [
        ...JSON.parse(bundle[VITE_LICENSES_FILE].source),
        ...serviceWorkerLibraries(),
      ];
      delete bundle[VITE_LICENSES_FILE];
      assertLicensesAreKnown(libraries);
      this.emitFile({
        type: "asset",
        fileName: LICENSES_FILE,
        source: `${[INTRODUCTION, ...describeFonts(), ...describeLibraries(libraries), ...describeTextures()].join("\n\n")}\n`,
      });
    },
  },
});
