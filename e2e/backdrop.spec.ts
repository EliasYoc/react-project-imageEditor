import { expect, test, type Page } from "@playwright/test";
import {
  colorDistance,
  documentRect,
  drag,
  expectColorAt,
  isColorful,
  isDark,
  isWhite,
  openBlankCanvas,
  openMenuItem,
  pointIn,
  screenColor,
  type Rgba,
} from "./helpers";

const PINK = { r: 255, g: 59, b: 96 };
/** Una de las manchas del preset «Neón». */
const CYAN = { r: 0, g: 229, b: 255 };

/** Abre el panel Fondo, elige el tipo y lo cierra. */
const chooseBackdrop = async (
  page: Page,
  type: "Ninguno" | "Color" | "Degradado",
  swatch?: string
) => {
  await page.getByRole("button", { name: "Fondo" }).click();
  const panel = page.getByRole("dialog", { name: "Fondo" });
  await panel
    .getByRole("radiogroup", { name: "Tipo de fondo" })
    .getByRole("radio", { name: type })
    .click();
  if (swatch) await panel.getByRole("button", { name: swatch }).click();
  await panel.getByRole("button", { name: "Cerrar" }).click();
  await expect(panel).toBeHidden();
};

test.describe("Fondo", () => {
  test("pone un color, un degradado y lo quita", async ({ page }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const center = pointIn(doc, 0.5, 0.5);

    await chooseBackdrop(page, "Color", "Color #ff3b60");
    await expect
      .poll(() => screenColor(page, center).then((c) => colorDistance(c, PINK)))
      .toBeLessThan(8);

    // Degradado: las esquinas opuestas tienen colores distintos.
    await chooseBackdrop(page, "Degradado");
    const corners = [
      pointIn(doc, 0.1, 0.1),
      pointIn(doc, 0.9, 0.9),
      pointIn(doc, 0.1, 0.9),
      pointIn(doc, 0.9, 0.1),
    ];
    await expectColorAt(page, corners[0], isColorful);
    const [a, b, c, d] = await Promise.all(
      corners.map((corner) => screenColor(page, corner))
    );
    expect(Math.max(colorDistance(a, b), colorDistance(c, d))).toBeGreaterThan(
      60
    );

    await chooseBackdrop(page, "Ninguno");
    await expectColorAt(page, center, isWhite);
  });

  test("radial: «Círculo» lo hace redondo en un documento alto", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page, "Historia");
    const doc = await documentRect(page);
    // A la misma proporción del centro, a la izquierda y arriba.
    const left = pointIn(doc, 0.05, 0.5);
    const top = pointIn(doc, 0.5, 0.05);
    const difference = async () =>
      colorDistance(
        await screenColor(page, left),
        await screenColor(page, top)
      );

    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Degradado" })
      .click();
    await panel.getByRole("button", { name: "Fuego" }).click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    if (!isMobile) await page.mouse.move(2, 2);
    // Óvalo (con las proporciones del documento): los dos, del mismo color.
    await expect.poll(difference).toBeLessThan(12);

    await page.getByRole("button", { name: "Fondo" }).click();
    await panel.getByRole("radio", { name: "Círculo" }).click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    if (!isMobile) await page.mouse.move(2, 2);
    // Círculo: arriba queda más lejos del centro, en proporción del radio.
    await expect.poll(difference).toBeGreaterThan(30);
  });

  test("el dial del ángulo va a la derecha del selector de color, arriba", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel.getByRole("radio", { name: "Degradado" }).click();

    const dial = panel.getByRole("slider", { name: "Ángulo" });
    await dial.scrollIntoViewIfNeeded();
    const dialBox = await dial.boundingBox();
    const colorBox = await panel
      .locator(".react-colorful__saturation")
      .boundingBox();
    if (!dialBox || !colorBox) throw new Error("No se ven el dial o el color");
    expect(dialBox.x).toBeGreaterThan(colorBox.x + colorBox.width);
    expect(Math.abs(dialBox.y - colorBox.y)).toBeLessThan(4);
  });

  test("en un lienzo horizontal, la vista previa ocupa todo el ancho", async ({
    page,
  }) => {
    await openBlankCanvas(page, "Horizontal");
    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel.getByRole("radio", { name: "Degradado" }).click();

    const previewBox = await panel
      .getByLabel("Vista previa del degradado")
      .boundingBox();
    // El ancho del panel por dentro: del selector de color al borde del dial.
    const colorBox = await panel
      .locator(".react-colorful__saturation")
      .boundingBox();
    const dialBox = await panel
      .getByRole("slider", { name: "Ángulo" })
      .boundingBox();
    if (!previewBox || !colorBox || !dialBox) {
      throw new Error("No se ven la vista previa, el color o el dial");
    }
    const contentWidth = dialBox.x + dialBox.width - colorBox.x;
    expect(Math.abs(previewBox.x - colorBox.x)).toBeLessThan(2);
    expect(Math.abs(previewBox.width - contentWidth)).toBeLessThan(2);
  });

  test("cónico: «Rayos» alterna amarillo y naranja alrededor del centro", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const radius = 0.3 * Math.min(doc.width, doc.height);
    /** Punto a `degrees` grados desde arriba, en el sentido del reloj. */
    const around = (degrees: number) => {
      const radians = (degrees * Math.PI) / 180;
      return {
        x: Math.round(doc.x + doc.width / 2 + radius * Math.sin(radians)),
        y: Math.round(doc.y + doc.height / 2 - radius * Math.cos(radians)),
      };
    };

    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Degradado" })
      .click();
    await panel.getByRole("button", { name: "Rayos" }).click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    if (!isMobile) await page.mouse.move(2, 2);

    // Doce rayos de 30°: amarillo los primeros 15° de cada uno, naranja el resto.
    const YELLOW = { r: 255, g: 214, b: 0 };
    const ORANGE = { r: 255, g: 140, b: 0 };
    const isYellow = (color: Rgba) => colorDistance(color, YELLOW) < 16;
    const isOrange = (color: Rgba) => colorDistance(color, ORANGE) < 16;
    await expectColorAt(page, around(7.5), isYellow);
    await expectColorAt(page, around(22.5), isOrange);
    await expectColorAt(page, around(37.5), isYellow);
    await expectColorAt(page, around(187.5), isYellow);
  });

  test("manchas: arrastrar una en la vista previa la mueve en el lienzo", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Degradado" })
      .click();
    await panel
      .getByRole("radiogroup", { name: "Forma" })
      .getByRole("radio", { name: "Manchas" })
      .click();
    await panel.getByRole("button", { name: "Neón" }).click();

    // La mancha cian de «Neón» está en (0,8; 0,7): se lleva arriba a la
    // derecha, donde no hay otra.
    const preview = panel.getByLabel(/Posición de las manchas/);
    await preview.scrollIntoViewIfNeeded();
    const box = await preview.boundingBox();
    if (!box) throw new Error("No se ve la vista previa de las manchas");
    await drag(
      page,
      [pointIn(box, 0.8, 0.7), pointIn(box, 0.92, 0.08)],
      isMobile
    );
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    if (!isMobile) await page.mouse.move(2, 2);

    await expect
      .poll(() =>
        screenColor(page, pointIn(doc, 0.92, 0.08)).then((c) =>
          colorDistance(c, CYAN)
        )
      )
      .toBeLessThan(70);
    // Donde estaba queda el fondo oscuro de «Neón».
    await expectColorAt(page, pointIn(doc, 0.8, 0.7), isDark);
  });

  test("«Borrar todo definitivamente» quita el dibujo y el color, y no se puede deshacer", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const center = pointIn(doc, 0.5, 0.5);
    await chooseBackdrop(page, "Color", "Color #ff3b60");
    await drag(
      page,
      [pointIn(doc, 0.3, 0.5), pointIn(doc, 0.7, 0.5)],
      isMobile
    );
    if (!isMobile) await page.mouse.move(2, 2);
    await expectColorAt(page, center, isDark);

    await openMenuItem(page, "Borrar todo definitivamente");
    await page
      .getByRole("alertdialog", { name: "¿Borrar todo definitivamente?" })
      .getByRole("button", { name: "Borrar todo" })
      .click();
    // Ni el trazo ni el color: el lienzo vuelve a ser blanco.
    await expectColorAt(page, center, isWhite);
    await expect(page.getByRole("button", { name: "Deshacer" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Rehacer" })).toBeDisabled();
  });
});
