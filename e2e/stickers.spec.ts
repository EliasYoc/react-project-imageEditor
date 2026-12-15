import { expect, test, type Page } from "@playwright/test";
import {
  documentRect,
  drag,
  expectBothColorsAt,
  expectCanvasExportsAnimation,
  expectColorAt,
  fakeShareSheet,
  fittedCenter,
  insertFile,
  isBlue,
  isRed,
  openBlankCanvas,
  pointIn,
  screenColor,
  tapAt,
  type Point,
  type Rgba,
} from "./helpers";

/**
 * Stickers de prueba: un Lottie de 64 × 64 a 30 fps y 12 fotogramas, rojo
 * los 6 primeros y azul los 6 últimos (200 ms cada color, como el GIF de
 * prueba). El .tgs es el mismo JSON comprimido con gzip, como los de Telegram.
 */
const STICKERS = ["e2e/fixtures/sticker.json", "e2e/fixtures/sticker.tgs"];

/**
 * Un sticker de 512 × 512 con una máscara de capa: un fondo rojo y, encima,
 * uno azul que solo se ve dentro de una franja horizontal en el centro (de
 * 128 px de alto).
 */
const MATTE_STICKER = "e2e/fixtures/sticker-matte.json";

type Hue = "rojo" | "azul" | "otro";

const exactHue = (color: Rgba): Hue =>
  isRed(color) ? "rojo" : isBlue(color) ? "azul" : "otro";

/** El rojo o el azul del sticker, aunque los oscurezca una capa encima. */
const isDimmedHue = ({ r, b }: Rgba): Hue =>
  r - b > 60 ? "rojo" : b - r > 60 ? "azul" : "otro";

/**
 * Los colores del sticker de prueba que se ven en `point` durante `ms`
 * milisegundos, mirando una y otra vez.
 */
const stickerColorsDuring = async (
  page: Page,
  point: Point,
  ms: number,
  hueOf: (color: Rgba) => Hue = exactHue
) => {
  const seen = new Set<Hue>();
  const end = Date.now() + ms;
  while (Date.now() < end) seen.add(hueOf(await screenColor(page, point)));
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

  test("el sticker se pinta en un worker, sin errores", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await openBlankCanvas(page);
    await insertFile(page, STICKERS[0]);
    await expectBothColorsAt(page, await fittedCenter(page));
    expect(
      page.workers().some((worker) => worker.url().includes("stickerWorker"))
    ).toBe(true);
    // Si el worker fallara, el sticker se pintaría en la página y lo diría
    // en la consola.
    expect(errors).toEqual([]);
  });

  test("sin workers, el sticker se pinta en la página y se mueve", async ({
    page,
  }) => {
    // Como sin OffscreenCanvas (Safari antes de la 16.4): el mismo camino.
    // OffscreenCanvas no se quita porque lo usan los helpers de los tests.
    await page.addInitScript(() => {
      delete (window as { Worker?: unknown }).Worker;
    });
    await openBlankCanvas(page);
    await insertFile(page, STICKERS[0]);
    await expectBothColorsAt(page, await fittedCenter(page));
    expect(page.workers()).toEqual([]);
  });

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

  test("mientras se dibuja, el sticker se queda quieto y al soltar sigue", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    // Antes del sticker: `documentRect` mide lo blanco que pasa por el centro.
    const doc = await documentRect(page);
    await insertFile(page, STICKERS[0]);
    const center = await fittedCenter(page);
    await expectBothColorsAt(page, center);
    // Tocar el fondo lo deselecciona y pasa a Dibujar.
    await tapAt(page, pointIn(doc, 0.5, 0.9), isMobile);

    // Un trazo lejos del sticker y, antes de soltarlo, se mira el sticker.
    let colors: Hue[] = [];
    await drag(
      page,
      [pointIn(doc, 0.2, 0.8), pointIn(doc, 0.8, 0.8)],
      isMobile,
      {
        beforeRelease: async () => {
          colors = await stickerColorsDuring(page, center, 600);
        },
      }
    );
    expect(colors).toHaveLength(1);
    expect(["rojo", "azul"]).toContain(colors[0]);

    await expectBothColorsAt(page, center);
  });

  test("mientras se escribe un texto, el sticker se queda quieto", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    // Antes del sticker: `documentRect` mide lo blanco que pasa por el centro.
    const doc = await documentRect(page);
    await insertFile(page, STICKERS[0]);
    // Mientras se abre, el sticker no está en el lienzo (`ElementsLayer`): el
    // arrastre tocaría el fondo. Con el worker tarda algo más en abrirse.
    await expectBothColorsAt(page, await fittedCenter(page));
    // El editor de texto sale en el centro, encima: el sticker se lleva a la
    // izquierda, donde solo lo tapa la capa oscura.
    const stickerSpot = pointIn(doc, 0.2, 0.5);
    await drag(page, [await fittedCenter(page), stickerSpot], isMobile);
    await expectBothColorsAt(page, stickerSpot);
    // Tocar el fondo lo deselecciona y pasa a Dibujar; desde allí, «Texto»
    // agrega un texto y abre su editor.
    await tapAt(page, pointIn(doc, 0.5, 0.9), isMobile);
    await page.getByRole("radio", { name: "Texto" }).click();
    const editor = page.getByRole("textbox", { name: "Texto" });
    await expect(editor).toBeFocused();
    await page.keyboard.type("Hola");

    // Bajo la capa oscura del editor, el rojo y el azul se ven más oscuros.
    const colors = await stickerColorsDuring(
      page,
      stickerSpot,
      600,
      isDimmedHue
    );
    expect(colors).toHaveLength(1);
    expect(["rojo", "azul"]).toContain(colors[0]);

    await page.keyboard.press("Escape");
    await expect(editor).toBeHidden();
    await expectBothColorsAt(page, stickerSpot);
  });

  test("un sticker con máscara de capa se ve entero en el lienzo", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    // Antes del sticker: `documentRect` mide lo blanco que pasa por el centro.
    const doc = await documentRect(page);
    await insertFile(page, MATTE_STICKER);
    const center = await fittedCenter(page);
    // El documento mide 1080 de ancho y el sticker, 512: lo de encima de la
    // franja (a un 30 % de su alto) es el fondo rojo. Antes, en el lienzo, la
    // máscara lo borraba casi todo, y en el centro no se veía nada.
    const stickerSide = (doc.width * 512) / 1080;
    await expectColorAt(page, center, isBlue);
    await expectColorAt(
      page,
      { x: center.x, y: center.y - stickerSide * 0.3 },
      isRed
    );
  });

  test("un lienzo con un sticker se exporta como un video de 15 s con el sticker moviéndose", async ({
    page,
    isMobile,
  }) => {
    // Componer y codificar 900 fotogramas tarda más que un test normal.
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await insertFile(page, STICKERS[0]);

    await expectCanvasExportsAnimation(page, isMobile);
  });
});
