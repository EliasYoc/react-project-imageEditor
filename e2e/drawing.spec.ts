import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  chooseBrush,
  colorDistance,
  documentRect,
  drag,
  expectColorAt,
  exportImage,
  fakeShareSheet,
  fittedCenter,
  isColorful,
  isDark,
  isWhite,
  openBlankCanvas,
  openPhoto,
  pinch,
  pointIn,
  readPng,
  screenPixels,
  stageRect,
  tapAt,
  type Pixels,
  type Point,
} from "./helpers";

/** Grosor en pantalla de un trazo horizontal que pasa por `point`. */
const strokeThickness = async (page: Page, point: Point) => {
  const column = await screenPixels(page, {
    x: point.x,
    y: point.y - 60,
    width: 1,
    height: 120,
  });
  let thickness = 0;
  for (let y = 0; y < column.height; y++) {
    if (!isWhite(column.at(0, y))) thickness++;
  }
  return thickness;
};

/** Cuántos píxeles de dos capturas de la misma zona se ven distintos. */
const differentPixels = (a: Pixels, b: Pixels) => {
  let count = 0;
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      if (colorDistance(a.at(x, y), b.at(x, y)) > 8) count++;
    }
  }
  return count;
};

/**
 * Dos puntos para subir el slider del tamaño arrastrándolo. Asoma por el
 * borde izquierdo: en el móvil no se ve entero.
 */
const pointsUpSlider = async (slider: Locator): Promise<Point[]> => {
  // El slider entero (Radix), no solo su pulgar invisible.
  const root = slider.locator(
    'xpath=ancestor::*[@data-orientation="vertical"][last()]'
  );
  const box = await root.boundingBox();
  if (!box) throw new Error("No se ve el slider");
  const x = Math.max(box.x + box.width / 2, 8);
  return [
    { x, y: box.y + box.height * 0.8 },
    { x, y: box.y + box.height * 0.35 },
  ];
};

test.describe("Dibujo", () => {
  test("dibuja un trazo, lo deshace y lo rehace", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const middle = pointIn(doc, 0.5, 0.5);

    await drag(
      page,
      [pointIn(doc, 0.3, 0.5), pointIn(doc, 0.7, 0.5)],
      isMobile
    );
    await expectColorAt(page, middle, isDark);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expectColorAt(page, middle, isWhite);
    await page.getByRole("button", { name: "Rehacer" }).click();
    await expectColorAt(page, middle, isDark);
  });

  test("mientras se dibuja, el trazo llega hasta el puntero, y al soltar no cambia", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page, "Pantalla");
    // El estabilizador la lleva unos 10 px por detrás del puntero, y su punta
    // es más fina que eso: bajo el puntero solo hay tinta si llega hasta él.
    await chooseBrush(page, "Caligrafía");
    const doc = await documentRect(page);
    const end = pointIn(doc, 0.7, 0.5);
    /** El final del trazo, con sitio de sobra alrededor. */
    const ending = () =>
      screenPixels(page, {
        x: Math.round(end.x) - 40,
        y: Math.round(end.y) - 20,
        width: 80,
        height: 40,
      });

    let whileDrawing = await ending();
    await drag(page, [pointIn(doc, 0.3, 0.5), end], isMobile, {
      beforeRelease: async () => {
        await expectColorAt(page, end, isDark);
        whileDrawing = await ending();
      },
    });
    await expect(page.getByRole("button", { name: "Deshacer" })).toBeEnabled();
    await expect
      .poll(async () => differentPixels(await ending(), whileDrawing))
      .toBe(0);
  });

  test("«Rellenar» pinta todo el lienzo, también en la imagen exportada", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    const doc = await documentRect(page);

    await page.getByRole("button", { name: "Rellenar el lienzo" }).click();
    await expectColorAt(page, pointIn(doc, 0.03, 0.03), isDark);
    await expectColorAt(page, pointIn(doc, 0.97, 0.97), isDark);

    const { bytes } = await exportImage(page, isMobile);
    const exported = await readPng(page, bytes, {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
    expect(isDark(exported.at(0, 0))).toBe(true);
  });

  test("tocar el lienzo con un menú abierto solo cierra el menú, sin dibujar", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const point = pointIn(doc, 0.5, 0.5);

    await page
      .getByRole("toolbar", { name: "Opciones del documento" })
      .getByRole("button", { name: "Más opciones", exact: true })
      .click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();

    await tapAt(page, point, isMobile);
    await expect(menu).toBeHidden();
    await expectColorAt(page, point, isWhite);
  });

  test("tocar el lienzo con el color del pincel abierto solo lo cierra, sin dibujar", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    // Arriba a la izquierda: en el móvil, lejos de la hoja del color.
    const point = pointIn(doc, 0.1, 0.1);

    await page.getByRole("button", { name: "Color del pincel" }).click();
    // En escritorio es un globo y en el móvil, una hoja: los dos, diálogos.
    const picker = page.getByRole("dialog", { name: "Color del pincel" });
    await expect(picker).toBeVisible();

    await tapAt(page, point, isMobile);
    await expect(picker).toBeHidden();
    await expectColorAt(page, point, isWhite);
  });

  test("el slider cambia el tamaño del pincel", async ({ page, isMobile }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const slider = page.getByRole("slider", { name: "Tamaño del pincel" });
    await expect(slider).toHaveAttribute("aria-valuetext", "16 px");

    const thin = pointIn(doc, 0.5, 0.35);
    await drag(
      page,
      [pointIn(doc, 0.3, 0.35), pointIn(doc, 0.7, 0.35)],
      isMobile
    );
    await expectColorAt(page, thin, isDark);
    const thinWidth = await strokeThickness(page, thin);

    if (isMobile) {
      await drag(page, await pointsUpSlider(slider), true);
    } else {
      await slider.focus();
      // Fin: el tamaño máximo. Con el ratón el trazo se afina por la
      // velocidad; así el grueso mide con holgura más del doble que el fino.
      await page.keyboard.press("End");
    }
    const size = parseInt((await slider.getAttribute("aria-valuetext")) ?? "");
    expect(size).toBeGreaterThan(40);

    const thick = pointIn(doc, 0.5, 0.65);
    await drag(
      page,
      [pointIn(doc, 0.3, 0.65), pointIn(doc, 0.7, 0.65)],
      isMobile
    );
    await expectColorAt(page, thick, isDark);
    expect(await strokeThickness(page, thick)).toBeGreaterThan(thinWidth * 2);
  });

  test("al arrastrar el slider del tamaño, un círculo enseña lo que mide el pincel hasta soltarlo", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const center = pointIn(doc, 0.5, 0.5);
    /** Lo que mide el círculo del centro del lienzo (0 = no se ve). */
    const circleWidth = async () => {
      const halfWidth = Math.floor(doc.width * 0.35);
      const row = await screenPixels(page, {
        x: center.x - halfWidth,
        y: center.y,
        width: 2 * halfWidth,
        height: 1,
      });
      const marked = Array.from({ length: row.width }, (_, x) => x).filter(
        (x) => !isWhite(row.at(x, 0))
      );
      return marked.length ? marked[marked.length - 1] - marked[0] : 0;
    };
    const slider = page.getByRole("slider", { name: "Tamaño del pincel" });

    await drag(page, await pointsUpSlider(slider), isMobile, {
      beforeRelease: async () => {
        await expect.poll(circleWidth).toBeGreaterThan(0);
        const size = parseInt(
          (await slider.getAttribute("aria-valuetext")) ?? ""
        );
        const onScreen = (size * doc.width) / 1080;
        expect(Math.abs((await circleWidth()) - onScreen)).toBeLessThan(4);
      },
    });
    await expect.poll(circleWidth).toBe(0);
  });

  test("el borrador quita la pintura", async ({ page, isMobile }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const line = [pointIn(doc, 0.3, 0.5), pointIn(doc, 0.7, 0.5)];
    const middle = pointIn(doc, 0.5, 0.5);
    await drag(page, line, isMobile);
    await expectColorAt(page, middle, isDark);

    const eraser = page.getByRole("button", {
      name: "Borrador: Borrador duro",
    });
    await eraser.click();
    await expect(eraser).toHaveAttribute("aria-pressed", "true");
    await drag(page, line, isMobile);
    await expectColorAt(page, middle, isWhite);
  });

  test("el resaltador tiñe la foto sin taparla", async ({ page, isMobile }) => {
    if (isMobile) await fakeShareSheet(page);
    await openPhoto(page);

    // El pincel activo se vuelve a pulsar para abrir la biblioteca.
    await page.getByRole("button", { name: "Pincel: Pluma" }).click();
    const library = page.getByRole("dialog", { name: "Pinceles" });
    await library
      .getByRole("button", { name: "Resaltador", exact: true })
      .click();
    await library.getByRole("button", { name: "Cerrar" }).click();
    // Sin esperar a que el panel termine de cerrarse, como haría una persona
    // rápida: el selector de color no debe cerrarse solo.
    await page.getByRole("button", { name: "Color del pincel" }).click();
    await page.getByRole("button", { name: "Color #ffcc00" }).click();
    if (isMobile) {
      await page
        .getByRole("dialog", { name: "Color del pincel" })
        .getByRole("button", { name: "Cerrar" })
        .click();
    } else {
      await page.keyboard.press("Escape");
    }

    // La foto es negra a la izquierda y blanca a la derecha; el trazo
    // amarillo cruza las dos mitades por el centro.
    const center = await fittedCenter(page);
    await drag(
      page,
      [
        { x: center.x - 80, y: center.y },
        { x: center.x + 80, y: center.y },
      ],
      isMobile
    );
    // Multiplica: sobre el blanco se ve amarillo y el negro sigue negro (un
    // pincel normal lo taparía).
    await expectColorAt(page, { x: center.x + 40, y: center.y }, isColorful);
    await expectColorAt(page, { x: center.x - 40, y: center.y }, isDark);

    // Igual en la imagen exportada (400 × 300, el trazo pasa por y = 150).
    const { bytes } = await exportImage(page, isMobile);
    const exported = await readPng(page, bytes, {
      x: 180,
      y: 150,
      width: 41,
      height: 1,
    });
    expect(isDark(exported.at(0, 0))).toBe(true);
    expect(isColorful(exported.at(40, 0))).toBe(true);
  });

  test("la capa del resaltador se crea al elegirlo, debajo de la pintura", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    // Cada capa es un <canvas> del tamaño de la pantalla, que ocupa memoria
    // aunque esté vacío: sin el resaltador, su capa no existe.
    const layers = page.locator(".konvajs-content > canvas");
    await expect(layers).toHaveCount(4);

    await page.getByRole("button", { name: "Pincel: Pluma" }).click();
    await page
      .getByRole("dialog", { name: "Pinceles" })
      .getByRole("button", { name: "Resaltador", exact: true })
      .click();
    await expect(layers).toHaveCount(5);
    // Entre el fondo y la pintura, multiplicada con el fondo.
    await expect(layers.nth(1)).toHaveCSS("mix-blend-mode", "multiply");
  });

  test("acerca y aleja el lienzo", async ({ page, isMobile }) => {
    await openBlankCanvas(page);
    const viewMenu = page.getByRole("button", {
      name: "Más opciones de la vista",
    });
    const menu = page.getByRole("menu");
    // El nivel de zoom se lee en el menú de la vista ("Zoom: 36 %").
    const percent = async () =>
      Number((await menu.getByText(/^Zoom:/).innerText()).match(/\d+/)?.[0]);
    await viewMenu.click();
    const fitted = await percent();

    if (isMobile) {
      // Tocar el botón cierra el menú: el toque cae en la capa invisible de
      // debajo del menú (MenuBackdrop), que tapa el botón.
      await viewMenu.click({ force: true });
      await expect(menu).toBeHidden();
      const stage = await stageRect(page);
      await pinch(
        page,
        { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 },
        80,
        240
      );
      await viewMenu.click();
    } else {
      // Acercar deja el menú abierto.
      await menu.getByRole("menuitem", { name: "Acercar" }).click();
    }
    await expect.poll(percent).toBeGreaterThan(fitted);

    await menu.getByRole("menuitem", { name: "Ajustar a la pantalla" }).click();
    await expect(menu).toBeHidden();
    await viewMenu.click();
    await expect.poll(percent).toBe(fitted);
  });

  test("ocultar las barras deja todo el sitio al lienzo", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const undo = page.getByRole("button", { name: "Deshacer" });
    const tools = page.getByRole("toolbar", { name: "Herramientas de dibujo" });
    const stage = await stageRect(page);
    // Justo debajo del borde de arriba, en el centro.
    const top = { x: stage.x + stage.width / 2, y: stage.y + 10 };
    await expect(undo).toBeVisible();
    if (!isMobile) await expectColorAt(page, top, isDark);

    // El botón del ojo, junto al menú de la vista.
    await page.getByRole("button", { name: "Ocultar las barras" }).click();
    await expect(undo).toBeHidden();
    await expect(tools).toBeHidden();
    // En escritorio el lienzo cuadrado manda el alto: ahora llega arriba.
    if (!isMobile) await expectColorAt(page, top, isWhite);

    // Sigue a la vista con las barras ocultas.
    await page.getByRole("button", { name: "Mostrar las barras" }).click();
    await expect(undo).toBeVisible();
    await expect(tools).toBeVisible();
  });
});
