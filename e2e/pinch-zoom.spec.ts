import { expect, test, type Page } from "@playwright/test";
import { openBlankCanvas, stageRect, type Point } from "./helpers";

/**
 * Pellizca con el protocolo de DevTools (CDP), como un dedo de verdad: con
 * "mouse" es el pellizco del trackpad (llega como rueda + Ctrl) y con "touch"
 * el de una pantalla táctil.
 */
const pinch = async (page: Page, at: Point, source: "mouse" | "touch") => {
  const session = await page.context().newCDPSession(page);
  await session.send("Input.synthesizePinchGesture", {
    ...at,
    scaleFactor: 2,
    gestureSourceType: source,
  });
  await session.detach();
};

const pageScale = (page: Page) =>
  page.evaluate(() => window.visualViewport?.scale ?? 1);

test("pellizcar fuera del lienzo no amplía la página", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  await expect(page.locator("#root")).not.toBeEmpty();
  const width = page.viewportSize()?.width ?? 0;

  await pinch(page, { x: width / 2, y: 30 }, isMobile ? "touch" : "mouse");

  expect(await pageScale(page)).toBe(1);
});

test("el pellizco del trackpad sobre el lienzo sigue acercándolo", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "El trackpad es de escritorio");
  await openBlankCanvas(page);
  const viewMenu = page.getByRole("button", {
    name: "Más opciones de la vista",
  });
  const menu = page.getByRole("menu");
  // El nivel de zoom se lee en el menú de la vista ("Zoom: 36 %").
  const percent = async () => {
    await viewMenu.click();
    const text = await menu.getByText(/^Zoom:/).innerText();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    return Number(text.match(/\d+/)?.[0]);
  };
  const fitted = await percent();
  const stage = await stageRect(page);

  await pinch(
    page,
    { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 },
    "mouse"
  );

  expect(await percent()).toBeGreaterThan(fitted);
  expect(await pageScale(page)).toBe(1);
});
