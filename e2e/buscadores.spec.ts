import { expect, test } from "@playwright/test";
import {
  SITE_DESCRIPTION,
  SITE_IMAGE_PATH,
  SITE_TITLE,
  SITE_URL,
} from "../src/lib/site";

test.describe("Buscadores y vista previa al compartir", () => {
  test("la página lleva el título, la descripción y su dirección", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(SITE_TITLE);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      SITE_DESCRIPTION
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      `${SITE_URL}/`
    );
  });

  test("la imagen de la vista previa está publicada", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      `${SITE_URL}${SITE_IMAGE_PATH}`
    );
    // En producción se pide con la dirección completa; aquí, en local.
    const image = await request.get(SITE_IMAGE_PATH);
    expect(image.ok()).toBe(true);
    expect(image.headers()["content-type"]).toBe("image/jpeg");
  });

  test("robots.txt lleva al sitemap, que tiene la dirección de la app", async ({
    request,
  }) => {
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain(`<loc>${SITE_URL}/</loc>`);
  });
});
