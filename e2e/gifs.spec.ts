import { expect, test } from "@playwright/test";
import {
  GIF_PATH,
  expectBothColorsAt,
  expectCanvasExportsAnimation,
  fakeShareSheet,
  fittedCenter,
  insertFile,
  openBlankCanvas,
  openMenuItem,
} from "./helpers";

test.describe("GIFs", () => {
  test("un GIF insertado se mueve en el lienzo", async ({ page }) => {
    await openBlankCanvas(page);
    await insertFile(page, GIF_PATH);
    // Se inserta en el centro de la vista: allí se ven sus dos fotogramas.
    await expectBothColorsAt(page, await fittedCenter(page));
  });

  test("«Borrar todo definitivamente» suelta el archivo del GIF, y el mismo GIF se vuelve a insertar y se mueve", async ({
    page,
  }) => {
    // Las URL blob: que la app crea y suelta.
    await page.addInitScript(() => {
      const urls = { created: [] as string[], revoked: [] as string[] };
      Object.assign(window, { __urls: urls });
      const create = URL.createObjectURL.bind(URL);
      const revoke = URL.revokeObjectURL.bind(URL);
      URL.createObjectURL = (object) => {
        const url = create(object);
        urls.created.push(url);
        return url;
      };
      URL.revokeObjectURL = (url) => {
        urls.revoked.push(url);
        revoke(url);
      };
    });
    const urls = () =>
      page.evaluate(
        () => (window as unknown as { __urls: Record<string, string[]> }).__urls
      );
    await openBlankCanvas(page);
    await insertFile(page, GIF_PATH);
    const center = await fittedCenter(page);
    await expectBothColorsAt(page, center);
    const [gifUrl] = (await urls()).created;

    await openMenuItem(page, "Borrar todo definitivamente");
    await page
      .getByRole("alertdialog", { name: "¿Borrar todo definitivamente?" })
      .getByRole("button", { name: "Borrar todo" })
      .click();
    await expect.poll(async () => (await urls()).revoked).toContain(gifUrl);

    await insertFile(page, GIF_PATH);
    await expectBothColorsAt(page, center);
  });

  test("un lienzo con un GIF se exporta como un video de 15 s con el GIF moviéndose", async ({
    page,
    isMobile,
  }) => {
    // Componer y codificar 900 fotogramas tarda más que un test normal.
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await insertFile(page, GIF_PATH);

    await expectCanvasExportsAnimation(page, isMobile);
  });

  test("también se exporta a 30 fps y con 30 segundos, si se elige", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await insertFile(page, GIF_PATH);

    await expectCanvasExportsAnimation(page, isMobile, {
      frameRate: 30,
      seconds: 30,
    });
  });
});
