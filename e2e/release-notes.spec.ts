import { expect, test } from "@playwright/test";
import { openBlankCanvas, openMenuItem } from "./helpers";

test("el aviso de novedades sale una vez después de actualizar y abre la lista", async ({
  page,
}) => {
  const notice = page.getByRole("button", { name: /^Novedades .+/ });
  const dialog = page.getByRole("dialog", { name: "Novedades" });

  // Primera visita: todo es nuevo, no hay nada que avisar.
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Novedades", exact: true })
  ).toBeVisible();
  await expect(notice).toBeHidden();

  // Lo último que vio es de una versión anterior.
  await page.evaluate(() =>
    localStorage.setItem("editor:novedad-vista", "2026-01-01")
  );
  await page.reload();
  await notice.click();
  await expect(dialog.getByRole("heading", { level: 3 }).first()).toBeVisible();
  await dialog.getByRole("button", { name: "Entendido" }).click();
  await expect(dialog).toBeHidden();
  await expect(notice).toBeHidden();

  await page.reload();
  await expect(
    page.getByRole("button", { name: "Novedades", exact: true })
  ).toBeVisible();
  await expect(notice).toBeHidden();
});

test("las novedades también se abren desde el menú del editor", async ({
  page,
}) => {
  await openBlankCanvas(page);
  await openMenuItem(page, "Novedades");
  const dialog = page.getByRole("dialog", { name: "Novedades" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
