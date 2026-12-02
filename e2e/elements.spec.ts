import { expect, test } from "@playwright/test";
import {
  PHOTO,
  expectColorAt,
  exportImage,
  fakeShareSheet,
  fittedCenter,
  insertFile,
  isDark,
  isWhite,
  openBlankCanvas,
  readPng,
} from "./helpers";

test.describe("Elementos", () => {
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
