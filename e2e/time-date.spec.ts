import { expect, test, type Page } from "@playwright/test";
import {
  countPixels,
  documentRect,
  exportImage,
  fakeShareSheet,
  isDark,
  isRed,
  openBlankCanvas,
  readPng,
  type Pixels,
  type Rgba,
} from "./helpers";

/** El 23 de diciembre de 2026 a las 9:41: la hora de «Ahora» y la fecha de «Hoy». */
const NOW = new Date(2026, 11, 23, 9, 41);

/**
 * «Insertar» → `item`: pone el sticker y abre su panel, `title`. Espera a
 * que el panel tenga el foco: se lo da Radix después de pintarse, y si el
 * test ya estaba escribiendo en un campo, ese campo lo pierde y vuelve a su
 * número (pasaba con varios tests a la vez).
 */
async function addSticker(page: Page, item: string, title: string) {
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("menuitem", { name: item }).click();
  const panel = page.getByRole("dialog", { name: title });
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  return panel;
}

/** Cuántos píxeles de `pixels` cumplen `predicate`. */
const countIn = (pixels: Pixels, predicate: (color: Rgba) => boolean) => {
  let count = 0;
  for (let y = 0; y < pixels.height; y++) {
    for (let x = 0; x < pixels.width; x++) {
      if (predicate(pixels.at(x, y))) count++;
    }
  }
  return count;
};

test.describe("Hora y fecha", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    // En el móvil, exportar abre la hoja de compartir (aquí, una falsa).
    if (isMobile) await fakeShareSheet(page);
    await page.clock.setFixedTime(NOW);
    await openBlankCanvas(page);
  });

  test("«Añadir hora» pone la de ahora; se escribe a mano, pasa a 12 h y vuelve, y «Ahora» la restaura; con «Volteo» se pinta en el lienzo", async ({
    page,
  }) => {
    const doc = await documentRect(page);
    const panel = await addSticker(page, "Añadir hora", "Hora");
    const hour = panel.getByLabel("Hora", { exact: true });
    const minutes = panel.getByLabel("Minutos");
    // El navegador de las pruebas está en español de España: 24 h.
    await expect(hour).toHaveValue("09");
    await expect(minutes).toHaveValue("41");

    // Solo deja escribir horas que existen: en 24 h, el 5 de «25» no entra.
    await hour.fill("");
    await hour.pressSequentially("25");
    await expect(hour).toHaveValue("2");
    await hour.pressSequentially("1");
    await minutes.fill("");
    await minutes.pressSequentially("05");
    await minutes.press("Enter");
    await expect(minutes).toHaveValue("05");

    await panel.getByRole("radio", { name: "12 h" }).click();
    await expect(hour).toHaveValue("9");
    await expect(panel.getByRole("radio", { name: "p. m." })).toBeChecked();
    await panel.getByRole("radio", { name: "a. m." }).click();
    await panel.getByRole("radio", { name: "24 h" }).click();
    await expect(hour).toHaveValue("09");
    await expect(minutes).toHaveValue("05");

    await panel.getByRole("button", { name: "Ahora" }).click();
    await expect(minutes).toHaveValue("41");

    // «Volteo» negro: sus tarjetas oscuras salen en el lienzo blanco.
    await panel.getByRole("radio", { name: "Volteo" }).click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect
      .poll(() => countPixels(page, doc, isDark))
      .toBeGreaterThan(500);
  });

  test("«Añadir fecha» pone la de hoy en el calendario rojo; otra fecha y «Hoy» la cambian", async ({
    page,
  }) => {
    const doc = await documentRect(page);
    const panel = await addSticker(page, "Añadir fecha", "Fecha");
    const date = panel.getByLabel("Fecha", { exact: true });
    await expect(date).toHaveValue("2026-12-23");

    await date.fill("2026-02-14");
    await expect(date).toHaveValue("2026-02-14");
    await panel.getByRole("button", { name: "Hoy" }).click();
    await expect(date).toHaveValue("2026-12-23");

    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect.poll(() => countPixels(page, doc, isRed)).toBeGreaterThan(300);
  });

  test("la imagen exportada lleva la fecha y la hora", async ({
    page,
    isMobile,
  }) => {
    // Primero la fecha y encima la hora: la hora tapa el centro del
    // calendario, y su cabecera roja queda a la vista.
    const date = await addSticker(page, "Añadir fecha", "Fecha");
    await date.getByRole("button", { name: "Cerrar" }).click();
    await expect(date).toBeHidden();
    const time = await addSticker(page, "Añadir hora", "Hora");
    await time.getByRole("radio", { name: "Volteo" }).click();
    // Empieza «Animado», y así se exportaría como video.
    await time.getByRole("radio", { name: "Quieto" }).click();
    await time.getByRole("button", { name: "Cerrar" }).click();
    await expect(time).toBeHidden();

    const { bytes } = await exportImage(page, isMobile);
    const exported = await readPng(page, bytes);
    expect(countIn(exported, isRed)).toBeGreaterThan(2000);
    expect(countIn(exported, isDark)).toBeGreaterThan(5000);
  });
});
