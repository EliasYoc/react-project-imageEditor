import { expect, test, type Page } from "@playwright/test";
import {
  expectBothColorsAt,
  expectCanvasExportsAnimation,
  fakeShareSheet,
  fittedCenter,
  insertFile,
  isBlue,
  isRed,
  openBlankCanvas,
  screenColor,
  type Point,
} from "./helpers";

/**
 * Stickers de prueba: un Lottie de 64 × 64 a 30 fps y 12 fotogramas, rojo
 * los 6 primeros y azul los 6 últimos (200 ms cada color, como el GIF de
 * prueba). El .tgs es el mismo JSON comprimido con gzip, como los de Telegram.
 */
const STICKERS = ["e2e/fixtures/sticker.json", "e2e/fixtures/sticker.tgs"];

/**
 * Los colores del sticker de prueba que se ven en `point` durante `ms`
 * milisegundos, mirando una y otra vez.
 */
const stickerColorsDuring = async (page: Page, point: Point, ms: number) => {
  const seen = new Set<string>();
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const color = await screenColor(page, point);
    seen.add(isRed(color) ? "rojo" : isBlue(color) ? "azul" : "otro");
  }
  return [...seen];
};

test.describe("Stickers", () => {
  for (const path of STICKERS) {
    test(`un sticker ${path.slice(path.lastIndexOf("."))} insertado se mueve en el lienzo`, async ({
      page,
    }) => {
      await openBlankCanvas(page);
      await insertFile(page, path);
      // Se inserta en el centro de la vista: allí se ven sus dos colores.
      await expectBothColorsAt(page, await fittedCenter(page));
    });
  }

  test("con un menú abierto, el sticker se queda quieto y al cerrarlo sigue", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await insertFile(page, STICKERS[0]);
    const center = await fittedCenter(page);
    await expectBothColorsAt(page, center);

    // El menú de insertar se abre bajo la cabecera, lejos del sticker.
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Más opciones", exact: true })
      .first()
      .click();
    await expect(page.getByRole("menu")).toBeVisible();
    // Cambia de color cada 200 ms: en 600 ms se vería cambiar.
    const colors = await stickerColorsDuring(page, center, 600);
    expect(colors).toHaveLength(1);
    expect(["rojo", "azul"]).toContain(colors[0]);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
    await expectBothColorsAt(page, center);
  });

  test("un lienzo con un sticker se exporta como un video de 15 s con el sticker moviéndose", async ({
    page,
    isMobile,
  }) => {
    // Componer y codificar 450 fotogramas tarda más que un test normal.
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await insertFile(page, STICKERS[0]);

    await expectCanvasExportsAnimation(page, isMobile);
  });
});
