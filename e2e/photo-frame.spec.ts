import { expect, test, type Page } from "@playwright/test";
import {
  countPixels,
  documentRect,
  exportImage,
  fakeShareSheet,
  insertedPanel,
  isBlue,
  isDark,
  openBlankCanvas,
  readPng,
  readSavedDrawing,
} from "./helpers";

/** Una foto toda azul, de 900 × 1200, hecha el 12 de marzo de 2024 (EXIF). */
const DATED_PHOTO_PATH = "e2e/fixtures/foto-con-fecha.jpg";

/** «Insertar» → «Marco» con la foto azul y, en su panel, el título «Toby». */
async function addTitledFrame(page: Page) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Marco" }).click();
  await (await chooser).setFiles(DATED_PHOTO_PATH);
  const panel = await insertedPanel(page, "Marco");
  await panel.getByLabel("Título").fill("Toby");
  return panel;
}

test.describe("Marco", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    // En el móvil, exportar abre la hoja de compartir (aquí, una falsa).
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
  });

  test("una foto con marco enseña su fecha y su título, y sale en la imagen exportada", async ({
    page,
    isMobile,
  }) => {
    const panel = await addTitledFrame(page);
    await expect(panel.getByText("12 de marzo de 2024")).toBeVisible();
    // La trae la foto: no se puede escribir otra.
    await expect(panel.getByLabel("Fecha", { exact: true })).toHaveCount(0);
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    const { bytes } = await exportImage(page, isMobile);
    const exported = await readPng(page, bytes);
    let photoPixels = 0;
    let inkPixels = 0;
    for (let y = 0; y < exported.height; y++) {
      for (let x = 0; x < exported.width; x++) {
        const color = exported.at(x, y);
        if (isBlue(color)) photoPixels++;
        else if (isDark(color)) inkPixels++;
      }
    }
    expect(photoPixels).toBeGreaterThan(50_000);
    // El título y la fecha.
    expect(inkPixels).toBeGreaterThan(500);
  });

  test("al recargar, «Seguir editando» abre el marco con su foto y su título", async ({
    page,
  }) => {
    // Se mide con el lienzo en blanco.
    const doc = await documentRect(page);
    const expectPhotoOnCanvas = () =>
      expect.poll(() => countPixels(page, doc, isBlue)).toBeGreaterThan(1000);

    const panel = await addTitledFrame(page);
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expectPhotoOnCanvas();
    await expect
      .poll(async () => (await readSavedDrawing(page))?.titles)
      .toEqual(["Toby"]);
    await page.reload();

    await page.getByRole("button", { name: "Seguir editando" }).click();
    await expectPhotoOnCanvas();
    await page.getByRole("button", { name: "Editar el marco" }).click();
    await expect(panel.getByLabel("Título")).toHaveValue("Toby");
    await expect(panel.getByText("12 de marzo de 2024")).toBeVisible();
  });
});
