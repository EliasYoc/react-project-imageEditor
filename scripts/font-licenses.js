import { readFileSync } from "node:fs";

/** El archivo, en la raíz de la web publicada. */
export const FONT_LICENSES_FILE = "licencias.txt";

/**
 * El autor de las fuentes cuyo archivo LICENSE no lo dice (la licencia Apache
 * va sin él) o lo dice mal (el de Source Code Pro pone «Google Inc.»). Sale
 * de los datos que lleva dentro la propia fuente.
 */
const COPYRIGHT_NOTICES = {
  "@fontsource/permanent-marker":
    "Copyright (c) 2010 by Font Diner, Inc. All rights reserved.",
  "@fontsource/special-elite":
    "Copyright (c) 2010 by Brian J. Bonislawsky DBA Astigmatic (AOETI). All rights reserved.",
  "@fontsource-variable/source-code-pro":
    "© 2023 Adobe (http://www.adobe.com/), with Reserved Font Name ‘Source’",
};

const INTRODUCTION = `Licencias de las fuentes de esta aplicación.

Las fuentes se incluyen sin modificar. Cada una conserva su autor y su licencia.`;

const SEPARATOR = "=".repeat(78);

const readProjectFile = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const fontPackages = () =>
  Object.keys(JSON.parse(readProjectFile("package.json")).dependencies).filter(
    (name) => name.startsWith("@fontsource")
  );

const describeFont = (packageName) =>
  [
    SEPARATOR,
    packageName.split("/")[1],
    SEPARATOR,
    COPYRIGHT_NOTICES[packageName],
    // Si a una fuente le falta su LICENSE, el build falla: no se publica sin él.
    readProjectFile(`node_modules/${packageName}/LICENSE`).trim(),
  ]
    .filter(Boolean)
    .join("\n\n");

/**
 * Plugin de Vite que publica el texto de las licencias de las fuentes junto a
 * la app: la OFL y la Apache piden que acompañen a los archivos. Se genera en
 * cada build con las fuentes que haya en package.json.
 */
export const fontLicenses = () => ({
  name: "font-licenses",
  apply: "build",
  generateBundle() {
    this.emitFile({
      type: "asset",
      fileName: FONT_LICENSES_FILE,
      source: `${[INTRODUCTION, ...fontPackages().map(describeFont)].join("\n\n")}\n`,
    });
  },
});
