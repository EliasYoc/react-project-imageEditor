import { expect, test } from "@playwright/test";
import {
  PHOTO,
  drag,
  expectColorAt,
  exportImage,
  fakeShareSheet,
  fittedCenter,
  insertFile,
  isDark,
  isWhite,
  openBlankCanvas,
  readPng,
  tapAt,
} from "./helpers";

test.describe("Elementos", () => {
  test("en Dibujar, arrastrar sobre una imagen no la selecciona; un clic sí, y pasa a Texto", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    await insertFile(page, PHOTO.path);
    const draw = page.getByRole("radio", { name: "Dibujar" });
    const text = page.getByRole("radio", { name: "Texto" });
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await draw.click();
    await expect(actions).toBeHidden();

    // La foto se inserta en el centro de la vista. Arrastrar sobre ella
    // dibuja (debajo de la foto, como todo el dibujo): sigue en Dibujar.
    const center = await fittedCenter(page);
    await drag(
      page,
      [
        { x: center.x - 30, y: center.y },
        { x: center.x + 30, y: center.y },
      ],
      isMobile
    );
    await expect(draw).toBeChecked();
    await expect(actions).toBeHidden();

    // Un clic sobre ella la selecciona, en modo Texto.
    await tapAt(page, center, isMobile);
    await expect(text).toBeChecked();
    await expect(actions).toBeVisible();
  });

  test("«Voltear» pone en espejo la imagen seleccionada, también al exportarla", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await insertFile(page, PHOTO.path);

    // La foto de prueba es negra a la izquierda y blanca a la derecha, y se
    // inserta seleccionada en el centro de la vista.
    const center = await fittedCenter(page);
    const left = { x: center.x - 15, y: center.y };
    const right = { x: center.x + 15, y: center.y };
    await expectColorAt(page, left, isDark);
    await expectColorAt(page, right, isWhite);

    await page
      .getByRole("toolbar", { name: "Acciones del elemento" })
      .getByRole("button", { name: "Voltear" })
      .click();
    await expectColorAt(page, left, isWhite);
    await expectColorAt(page, right, isDark);

    // Exportada (1080 × 1080, con la foto en el centro) sale igual.
    const { bytes } = await exportImage(page, isMobile);
    const row = await readPng(page, bytes, {
      x: 520,
      y: 540,
      width: 41,
      height: 1,
    });
    expect(isWhite(row.at(0, 0))).toBe(true);
    expect(isDark(row.at(40, 0))).toBe(true);
  });
});
