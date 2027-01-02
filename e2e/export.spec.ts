import { expect, test } from "@playwright/test";
import {
  PHOTO,
  documentRect,
  drag,
  expectColorAt,
  exportImage,
  fakeKeyboard,
  fakeShareSheet,
  isDark,
  isWhite,
  openBlankCanvas,
  openPhoto,
  pngSize,
  pointIn,
  readPng,
  screenPixels,
  setKeyboardHeight,
  openMenuItem,
  type Rgba,
} from "./helpers";

test.describe("Exportar", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    // En el móvil se abre la hoja de compartir (aquí, una falsa).
    if (isMobile) await fakeShareSheet(page);
  });

  test("guarda el dibujo con el nombre sugerido y el tamaño del lienzo", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    await drag(
      page,
      [pointIn(doc, 0.3, 0.5), pointIn(doc, 0.7, 0.5)],
      isMobile
    );
    await expectColorAt(page, pointIn(doc, 0.5, 0.5), isDark);

    const { name, bytes } = await exportImage(page, isMobile);
    expect(name).toMatch(/^dibujo-\d{4}-\d{2}-\d{2}\.png$/);
    if (!isMobile) {
      // El aviso dura 4 s: se comprueba enseguida.
      await expect(
        page.getByText(`Imagen descargada: ${name}`, { exact: true })
      ).toBeVisible();
    }
    expect(pngSize(bytes)).toEqual({ width: 1080, height: 1080 });
    // El trazo está en el centro, a la resolución del documento.
    const pixels = await readPng(page, bytes, {
      x: 540,
      y: 540,
      width: 1,
      height: 1,
    });
    expect(isDark(pixels.at(0, 0))).toBe(true);
  });

  test("una foto sale con su nombre y su resolución original", async ({
    page,
    isMobile,
  }) => {
    await openPhoto(page);
    const { name, bytes } = await exportImage(page, isMobile);
    expect(name).toBe("foto-editada.png");
    expect(pngSize(bytes)).toEqual({
      width: PHOTO.width,
      height: PHOTO.height,
    });
    const pixels = await readPng(page, bytes);
    expect(isDark(pixels.at(100, 150))).toBe(true);
    expect(isWhite(pixels.at(300, 150))).toBe(true);
  });

  test("el nombre se puede cambiar", async ({ page, isMobile }) => {
    await openBlankCanvas(page);
    // Cancelar no guarda el nombre escrito: al volver, está el sugerido.
    await openMenuItem(page, "Exportar");
    const dialog = page.getByRole("dialog", { name: "Exportar imagen" });
    const field = dialog.getByRole("textbox", { name: "Nombre del archivo" });
    await field.fill("otro nombre");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
    await openMenuItem(page, "Exportar");
    await expect(field).toHaveValue(/^dibujo-/);
    await dialog.getByRole("button", { name: "Cancelar" }).click();

    const { name } = await exportImage(page, isMobile, "mi dibujo");
    expect(name).toBe("mi dibujo.png");
  });

  test("el teclado del móvil no tapa el diálogo ni el campo del nombre", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "El teclado virtual es del móvil");
    await fakeKeyboard(page);
    await openBlankCanvas(page);
    await openMenuItem(page, "Exportar");
    const dialog = page.getByRole("dialog", { name: "Exportar imagen" });
    const field = dialog.getByRole("textbox", { name: "Nombre del archivo" });
    // Al abrirse crece un poco: se mide cuando ya terminó.
    await expect
      .poll(() => dialog.evaluate((node) => node.getAnimations().length))
      .toBe(0);
    const withoutKeyboard = await dialog.boundingBox();

    // Con el segundo alto, el diálogo no cabe: se desplaza por dentro.
    for (const visibleHeight of [360, 130]) {
      await field.focus();
      const windowHeight = await setKeyboardHeight(page, 0);
      await setKeyboardHeight(page, windowHeight - visibleHeight);
      for (const part of [dialog, field]) {
        const box = await part.boundingBox();
        expect(box?.y).toBeGreaterThanOrEqual(0);
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(visibleHeight);
      }
    }

    await setKeyboardHeight(page, 0);
    expect(await dialog.boundingBox()).toEqual(withoutKeyboard);
  });

  test("la cuadrícula se ve en el lienzo, clara si es oscuro, y no sale en la imagen", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    // Un trozo de la línea vertical del centro, lejos de las horizontales.
    const line = pointIn(doc, 0.5, 0.3);
    const seesColor = async (matches: (color: Rgba) => boolean) => {
      const zone = { x: line.x - 4, y: line.y, width: 9, height: 1 };
      const pixels = await screenPixels(page, zone);
      return Array.from({ length: zone.width }, (_, x) =>
        matches(pixels.at(x, 0))
      ).includes(true);
    };
    const isGray = ({ r }: Rgba) => r > 60 && r < 220;
    expect(await seesColor(isGray)).toBe(false);

    await page
      .getByRole("button", { name: "Más opciones de la vista" })
      .click();
    await page.getByRole("menuitemcheckbox", { name: "Cuadrícula" }).click();
    await page.getByRole("menuitemradio", { name: "Grande" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden();
    await expect.poll(() => seesColor(isGray)).toBe(true);

    // Todo negro: la cuadrícula pasa a blanca. En el móvil, la línea cae entre
    // dos píxeles y su brillo (178) se reparte: el más claro baja hasta 89. Si
    // siguiera negra, su borde blanco no pasaría de 71.
    await page.getByRole("button", { name: "Rellenar el lienzo" }).click();
    await expect.poll(() => seesColor(({ r }) => r > 80 && r < 240)).toBe(true);

    const { bytes } = await exportImage(page, isMobile);
    const image = await readPng(page, bytes, {
      x: 520,
      y: 324,
      width: 40,
      height: 1,
    });
    for (let x = 0; x < image.width; x++) {
      expect(image.at(x, 0)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
    }
  });
});
