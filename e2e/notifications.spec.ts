import { expect, test, type Page } from "@playwright/test";
import {
  colorDistance,
  countPixels,
  documentRect,
  isRed,
  openBlankCanvas,
  type Rect,
  type Rgba,
} from "./helpers";

/** El verde de «Éxito» con fondo claro (`TOAST_KIND_COLORS`). */
const SUCCESS_GREEN = { r: 21, g: 128, b: 61 };
const isSuccessGreen = (color: Rgba) =>
  colorDistance(color, SUCCESS_GREEN) < 40;

/** «Insertar» → «Añadir notificación»: abre su panel. */
async function addNotification(page: Page) {
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("menuitem", { name: "Añadir notificación" }).click();
  const panel = page.getByRole("dialog", { name: /^Notificación/ });
  await expect(panel).toBeVisible();
  return panel;
}

/** La franja de arriba del documento, donde sale la primera notificación. */
const topBand = (doc: Rect): Rect => ({
  x: Math.round(doc.x),
  y: Math.round(doc.y),
  width: Math.round(doc.width),
  height: Math.round(doc.height * 0.3),
});

test.describe("Notificaciones", () => {
  test("«Añadir notificación» la pinta arriba del documento, y elegir Error cambia su color", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    const band = topBand(await documentRect(page));
    const panel = await addNotification(page);

    // Al cerrar el panel se queda quieta y abierta: el icono y el título en verde.
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect
      .poll(() => countPixels(page, band, isSuccessGreen))
      .toBeGreaterThan(50);
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(actions.getByRole("button", { name: "Voltear" })).toHaveCount(
      0
    );
    await expect(actions.getByRole("button", { name: "Duplicar" })).toHaveCount(
      0
    );

    await actions
      .getByRole("button", { name: "Editar la notificación" })
      .click();
    await panel.getByRole("radio", { name: "Error" }).click();
    await expect(panel.getByLabel("Título", { exact: true })).toHaveValue(
      "Algo salió mal"
    );
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect.poll(() => countPixels(page, band, isRed)).toBeGreaterThan(50);
    expect(await countPixels(page, band, isSuccessGreen)).toBe(0);
  });

  test("«Añadir otra después» pone la 2 detrás de la 1, sin cruzarse", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    const panel = await addNotification(page);
    await expect(
      panel.getByRole("button", { name: "Notificación 1, de 0:00 a 0:09,6" })
    ).toBeVisible();

    await panel.getByRole("button", { name: "Añadir otra después" }).click();
    await expect(
      page.getByRole("dialog", { name: "Notificación 2 de 2" })
    ).toBeVisible();
    // La 1 no se mueve; la 2 sale 1 s después de que termine.
    await expect(
      panel.getByRole("button", { name: "Notificación 1, de 0:00 a 0:09,6" })
    ).toBeVisible();
    await expect(
      panel.getByRole("button", {
        name: "Notificación 2, de 0:10,6 a 0:17,2",
      })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(panel.getByRole("radio", { name: "Info" })).toBeChecked();
  });
});
