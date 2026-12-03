import { expect, test } from "@playwright/test";
import {
  PHOTO,
  documentRect,
  drag,
  expectColorAt,
  exportImage,
  fakeShareSheet,
  fittedCenter,
  insertFile,
  isDark,
  isWhite,
  openBlankCanvas,
  pointIn,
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

  test("en Texto, quitar la selección pasa a Dibujar, y ese toque no dibuja", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    // Antes de la foto: `documentRect` mide lo blanco que pasa por el centro.
    const doc = await documentRect(page);
    // La foto queda seleccionada en modo Texto, en el centro (como mucho, la
    // mitad del documento): las esquinas quedan libres. Su mitad izquierda es
    // negra.
    await insertFile(page, PHOTO.path);
    const center = await fittedCenter(page);
    const onPhoto = { x: center.x - 20, y: center.y };
    const draw = page.getByRole("radio", { name: "Dibujar" });
    const text = page.getByRole("radio", { name: "Texto" });
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(text).toBeChecked();
    await expect(actions).toBeVisible();
    await expectColorAt(page, onPhoto, isDark);

    await tapAt(page, pointIn(doc, 0.1, 0.1), isMobile);
    await expect(draw).toBeChecked();
    await expect(actions).toBeHidden();
    await expect(
      page.getByRole("toolbar", { name: "Herramientas de dibujo" })
    ).toBeVisible();

    // Ese toque no añadió un trazo (con el dedo sería casi invisible): el
    // último paso del historial sigue siendo la foto, y Deshacer la quita.
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expectColorAt(page, onPhoto, isWhite);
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
