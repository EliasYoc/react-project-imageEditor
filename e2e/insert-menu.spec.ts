import { expect, test } from "@playwright/test";
import { openBlankCanvas } from "./helpers";

test.describe("Menú «Insertar»", () => {
  test("un doble toque en una opción pone un solo elemento, y al cerrar su panel el foco vuelve a «Insertar»", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    const insert = page.getByRole("button", { name: "Insertar", exact: true });
    await insert.click();
    const menu = page.getByRole("dialog", { name: "Insertar" });
    // Se cierra con una animación: el segundo toque llega con el menú a la vista.
    await menu.getByRole("button", { name: "Hora" }).dblclick();
    const panel = page.getByRole("dialog", { name: "Hora" });
    await expect(panel).toBeFocused();
    await expect(menu).toBeHidden();

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(insert).toBeFocused();

    const undo = page.getByRole("button", { name: "Deshacer", exact: true });
    await undo.click();
    await expect(undo).toBeDisabled();
  });
});
