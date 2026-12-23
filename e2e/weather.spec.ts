import { expect, test, type Page } from "@playwright/test";
import {
  countPixels,
  documentRect,
  openBlankCanvas,
  type Rgba,
} from "./helpers";

/** El naranja del fondo de «Soleado». */
const isSunnyOrange = ({ r, g, b }: Rgba) =>
  r > 200 && g > 70 && g < 200 && b < 110;

/** «Insertar» → «Añadir clima»: abre su panel. */
async function addWeather(page: Page) {
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("menuitem", { name: "Añadir clima" }).click();
  const panel = page.getByRole("dialog", { name: "Clima" });
  await expect(panel).toBeVisible();
  return panel;
}

test.describe("Clima", () => {
  test("«Añadir clima» lo pinta en el lienzo; 30 °C pasa a 86 °F y vuelve a 30; otra vez «Añadir clima» edita el mismo", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const panel = await addWeather(page);
    const temperature = panel.getByLabel("Temperatura");
    await expect(temperature).toHaveValue("24");

    await temperature.fill("30");
    await panel.getByRole("radio", { name: "°F" }).click();
    await expect(temperature).toHaveValue("86");
    await panel.getByRole("radio", { name: "°C" }).click();
    await expect(temperature).toHaveValue("30");

    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect
      .poll(() => countPixels(page, doc, isSunnyOrange))
      .toBeGreaterThan(500);
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(actions.getByRole("button", { name: "Voltear" })).toHaveCount(
      0
    );
    await expect(actions.getByRole("button", { name: "Duplicar" })).toHaveCount(
      0
    );

    // Solo hay uno: abre el mismo, con lo escrito (uno nuevo saldría a 24).
    const again = await addWeather(page);
    await expect(again.getByLabel("Temperatura")).toHaveValue("30");
  });
});
