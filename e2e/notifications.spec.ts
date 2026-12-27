import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  colorDistance,
  countPixels,
  documentRect,
  exportVideo,
  fakeShareSheet,
  isDark,
  isRed,
  isWhite,
  openBlankCanvas,
  readVideo,
  type Rect,
  type Rgba,
} from "./helpers";

/** El verde de «Éxito» con fondo claro (el primer tono de `TOAST_KIND_TONES`). */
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

/** El panel entra deslizándose: espera a que ya esté en su sitio. */
async function waitUntilStill(panel: Locator) {
  await expect
    .poll(() => panel.evaluate((element) => element.getAnimations().length))
    .toBe(0);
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
    await panel.getByRole("radio", { name: "Estilo" }).click();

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
    // Al abrirse de nuevo, el panel vuelve a la pestaña Mensaje.
    await expect(panel.getByRole("radio", { name: "Mensaje" })).toBeChecked();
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
      panel.getByRole("button", { name: "Notificación 1, de 0:00 a 0:08,6" })
    ).toBeVisible();

    await waitUntilStill(panel);

    // Desde otra pestaña, añadir vuelve a «Mensaje», con el título de la nueva.
    await panel.getByRole("radio", { name: "Tiempo" }).click();
    await panel.getByRole("button", { name: "Añadir otra después" }).click();
    await expect(
      page.getByRole("dialog", { name: "Notificación 2 de 2" })
    ).toBeVisible();
    await expect(panel.getByRole("radio", { name: "Mensaje" })).toBeChecked();
    await expect(panel.getByRole("textbox", { name: "Título" })).toHaveValue(
      "Nueva versión"
    );
    // La 1 no se mueve; la 2 sale 1 s después de que termine.
    await expect(
      panel.getByRole("button", { name: "Notificación 1, de 0:00 a 0:08,6" })
    ).toBeVisible();
    await expect(
      panel.getByRole("button", {
        name: "Notificación 2, de 0:09,6 a 0:16,2",
      })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(panel.getByRole("radio", { name: "Info" })).toBeChecked();

    // La barra de debajo de la notificación crece con ‹ y ›: no ensancha la
    // página, que en el móvil cortaba el panel por la derecha.
    await expect(
      page.getByRole("button", {
        name: "Notificación anterior",
        includeHidden: true,
      })
    ).toBeVisible();
    const pageWidth = await page.evaluate(async () => {
      for (let frame = 0; frame < 5; frame++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return window.innerWidth;
    });
    expect(pageWidth).toBe(page.viewportSize()?.width);

    // En la barra del lienzo, ‹ y › pasan de una a otra.
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    const previous = actions.getByRole("button", {
      name: "Notificación anterior",
    });
    const next = actions.getByRole("button", {
      name: "Siguiente notificación",
    });
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(previous).toBeDisabled();
    await expect(next).toBeEnabled();
    await actions
      .getByRole("button", { name: "Editar la notificación" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Notificación 1 de 2" })
    ).toBeVisible();

    // «Mover después» la cambia con la 2: la Info (más corta) pasa delante y
    // las dos siguen ocupando de 0:00 a 0:16,2.
    const moveAfter = panel.getByRole("button", { name: "Mover después" });
    await moveAfter.click();
    await expect(
      page.getByRole("dialog", { name: "Notificación 2 de 2" })
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Notificación 1, de 0:00 a 0:06,6" })
    ).toBeVisible();
    await expect(
      panel.getByRole("button", {
        name: "Notificación 2, de 0:07,6 a 0:16,2",
      })
    ).toHaveAttribute("aria-pressed", "true");
    await expect(panel.getByRole("radio", { name: "Éxito" })).toBeChecked();
    await expect(moveAfter).toBeDisabled();
  });

  test("al deslizar el panel, las pestañas se quedan pegadas arriba y no se mueven al cambiar de una a otra", async ({
    page,
    isMobile,
  }) => {
    // Bajo, para que lo de cada pestaña no quepa entero (también en escritorio).
    await page.setViewportSize({ width: isMobile ? 393 : 1100, height: 540 });
    await openBlankCanvas(page);
    const panel = await addNotification(page);
    await waitUntilStill(panel);
    const topOf = async (locator: Locator) =>
      (await locator.boundingBox())?.y ?? 0;
    const tabs = panel.getByLabel("Qué editar");
    const close = panel.getByRole("button", { name: "Cerrar" });

    // Hasta abajo del todo.
    await tabs.evaluate((element) => {
      let scroller = element.parentElement;
      while (scroller && getComputedStyle(scroller).overflowY !== "auto") {
        scroller = scroller.parentElement;
      }
      scroller?.scrollTo(0, scroller.scrollHeight);
    });
    const stuckTop = await topOf(tabs);
    const underTitle = stuckTop - (await topOf(close));
    expect(underTitle).toBeGreaterThan(30);
    expect(underTitle).toBeLessThan(80);

    // «Tiempo» es más corta: se ve desde su principio y la barra no baja.
    await panel.getByRole("radio", { name: "Tiempo" }).click();
    const firstLabel = panel.getByText("Aparece en");
    await expect(firstLabel).toBeVisible();
    expect(await topOf(firstLabel)).toBeGreaterThan(stuckTop + 38);
    expect(Math.abs((await topOf(tabs)) - stuckTop)).toBeLessThanOrEqual(1);
  });

  test("en el video exportado, cada una sale en su momento y el video dura hasta que termina la última", async ({
    page,
    isMobile,
  }) => {
    // Componer y codificar 516 fotogramas tarda más que un test normal.
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    const panel = await addNotification(page);
    await panel.getByRole("radio", { name: "Estilo" }).click();
    await panel.getByRole("radio", { name: "Oscuro" }).click();
    // La 2 copia el fondo oscuro y el sitio de la 1.
    await panel.getByRole("button", { name: "Añadir otra después" }).click();
    await expect(
      page.getByRole("dialog", { name: "Notificación 2 de 2" })
    ).toBeVisible();
    // Añadir vuelve a «Mensaje».
    await panel.getByRole("radio", { name: "Estilo" }).click();
    await expect(panel.getByRole("radio", { name: "Oscuro" })).toBeChecked();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    const { bytes } = await exportVideo(page, isMobile, { frameRate: 30 });
    // En el video de 1080 × 1080, la primera mide el 70 % (756 px) y está
    // centrada a 43 px de arriba: su caja oscura va de y = 146 a 339. El
    // punto cae en su margen izquierdo, sin letras.
    const exported = await readVideo(page, bytes, {
      // La 1, abierta; el segundo de hueco entre las dos; la 2, abierta.
      times: [5, 9.1, 12],
      points: [{ x: 180, y: 243 }],
    });
    // La 1 dura 8,6 s; la 2 sale en 9,6 y dura 6,6.
    expect(exported.duration).toBeCloseTo(16.2, 0);
    const [first, gap, second] = exported.colors.map(([color]) => color);
    expect(isDark(first)).toBe(true);
    expect(isWhite(gap)).toBe(true);
    expect(isDark(second)).toBe(true);
  });
});
