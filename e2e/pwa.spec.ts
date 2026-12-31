import { expect, test, type Page } from "@playwright/test";
import {
  documentRect,
  drag,
  expectColorAt,
  expectDocumentVisible,
  isDark,
  openMenuItem,
  pointIn,
} from "./helpers";
import { SITE_NAME } from "../src/lib/site";

// El service worker es el mismo en cualquier pantalla: basta con escritorio.
test.skip(({ isMobile }) => isMobile, "Basta con probarlo en escritorio");

/** Primera visita: se instala el service worker y, al recargar, controla la página. */
async function installApp(page: Page) {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller))
    .not.toBeNull();
}

/**
 * Simula que se publica una versión nueva: registra el mismo service worker
 * con otra URL. Para el navegador es una versión distinta, que se instala y
 * espera, como después de un deploy.
 */
async function publishNewVersion(page: Page) {
  // Al recargar, la app registra otra vez `/sw.js`. Con la URL de antes sería
  // una tercera versión, y la app se recargaría de nuevo en mitad del test.
  await page.addInitScript(() => {
    const { serviceWorker } = navigator;
    const register = serviceWorker.register.bind(serviceWorker);
    serviceWorker.register = (_url, options) =>
      register("/sw.js?version=2", options);
  });
  // Sin esperar: si la app se recarga sola, no corta esta llamada.
  await page.evaluate(() => {
    void navigator.serviceWorker.register("/sw.js?version=2");
  });
}

/** La URL del service worker que controla la página. */
const controllerUrl = (page: Page) =>
  page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? "");

/** Marca la página para saber si se recargó (la marca se pierde al recargar). */
const markPage = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { marked: boolean }).marked = true;
  });
const isMarked = (page: Page) => page.evaluate(() => "marked" in window);

test.describe("PWA", () => {
  test("el manifest permite instalar la app", async ({ page }) => {
    await page.goto("/");
    const href = await page
      .locator('link[rel="manifest"]')
      .getAttribute("href");
    expect(href).toBeTruthy();
    const response = await page.request.get(href ?? "");
    expect(response.ok()).toBe(true);
    const manifest = await response.json();
    expect(manifest).toMatchObject({
      name: SITE_NAME,
      display: "standalone",
      start_url: "/",
    });
    expect(manifest.icons).toContainEqual(
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" })
    );
  });

  test("funciona sin conexión después de la primera visita", async ({
    page,
    context,
  }) => {
    await installApp(page);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { name: SITE_NAME })).toBeVisible();

    // El editor (que se descarga aparte) también está guardado.
    await page
      .getByRole("button", { name: /^Publicación de Instagram,/ })
      .click();
    await expectDocumentVisible(page);
    const doc = await documentRect(page);
    await drag(page, [pointIn(doc, 0.3, 0.5), pointIn(doc, 0.7, 0.5)], false);
    await expectColorAt(page, pointIn(doc, 0.5, 0.5), isDark);
  });

  test("las licencias se abren, también con la app instalada", async ({
    page,
  }) => {
    await installApp(page);
    // El service worker responde a las demás rutas con la app.
    await page.goto("/licencias.txt");
    const text = page.locator("body");
    await expect(text).toContainText("SIL OPEN FONT LICENSE Version 1.1");
    await expect(text).toContainText("Apache License");
    // Una biblioteca de la app y una del service worker.
    await expect(text).toContainText("react-dom");
    await expect(text).toContainText("workbox-core");
  });

  test("sin documento, la versión nueva se aplica sola", async ({ page }) => {
    await installApp(page);
    await markPage(page);

    const reloaded = page.waitForEvent("load");
    await publishNewVersion(page);
    // Se recarga sola para usarla y sigue en el inicio.
    await reloaded;
    expect(await isMarked(page)).toBe(false);
    expect(await controllerUrl(page)).toContain("version=2");
    await expect(page.getByRole("heading", { name: SITE_NAME })).toBeVisible();
  });

  test("«Buscar actualizaciones» pregunta en el momento y dice lo que encontró", async ({
    page,
  }) => {
    await installApp(page);
    await page
      .getByRole("button", { name: /^Publicación de Instagram,/ })
      .click();
    await expectDocumentVisible(page);

    await openMenuItem(page, "Buscar actualizaciones");
    await expect(
      page.getByText("Ya tienes la última versión", { exact: true })
    ).toBeVisible();
  });

  test("con un dibujo, ofrece Actualizar, y después se puede seguir editando", async ({
    page,
  }) => {
    await installApp(page);
    await page
      .getByRole("button", { name: /^Publicación de Instagram,/ })
      .click();
    await expectDocumentVisible(page);
    const doc = await documentRect(page);
    const middle = pointIn(doc, 0.5, 0.5);
    await drag(page, [pointIn(doc, 0.3, 0.5), pointIn(doc, 0.7, 0.5)], false);
    await expectColorAt(page, middle, isDark);
    await markPage(page);

    await publishNewVersion(page);
    const update = page.getByRole("button", {
      name: "Actualizar a la versión nueva",
    });
    await expect(update).toBeVisible();
    // Flota debajo del selector de modo, no en la fila de la cabecera.
    const modeBox = await page
      .getByRole("radiogroup", { name: "Modo" })
      .boundingBox();
    const updateBox = await update.boundingBox();
    expect(updateBox!.y).toBeGreaterThan(modeBox!.y + modeBox!.height);
    // No se recargó: el dibujo sigue ahí y la versión nueva espera.
    expect(await isMarked(page)).toBe(true);
    expect(await controllerUrl(page)).not.toContain("version=2");

    // Guarda el dibujo y recarga con la versión nueva, sin preguntar.
    const reloaded = page.waitForEvent("load");
    await update.click();
    await reloaded;
    await expect(page.getByRole("heading", { name: SITE_NAME })).toBeVisible();
    expect(await isMarked(page)).toBe(false);
    expect(await controllerUrl(page)).toContain("version=2");
    await page.getByRole("button", { name: "Seguir editando" }).click();
    await expectColorAt(page, middle, isDark);
  });
});
