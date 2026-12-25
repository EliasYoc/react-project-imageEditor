/*
 * La carpeta se puede copiar a otro proyecto tal cual: ningún archivo
 * importa nada de fuera de ella (ni de la app, ni bibliotecas).
 */

const sources = import.meta.glob<string>(["./*.ts", "!./*.test.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Lo que importa cada archivo: `from "…"` e `import("…")`. */
const importedPaths = (source: string) =>
  [...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(
    ([, path]) => path
  );

describe("canvasToast", () => {
  it("tiene archivos que revisar", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(5);
  });

  it.each(Object.entries(sources))(
    "%s solo importa de su propia carpeta",
    (_, source) => {
      for (const path of importedPaths(source)) {
        expect(path).toMatch(/^\.\/[^/]+$/);
      }
    }
  );
});
