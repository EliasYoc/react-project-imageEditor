import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  colorDistance,
  documentRect,
  drag,
  expectColorAt,
  exportImage,
  exportVideo,
  fakeShareSheet,
  isColorful,
  isDark,
  isWhite,
  openBlankCanvas,
  openMenuItem,
  openPhoto,
  photoRect,
  pointIn,
  readPng,
  readVideo,
  screenColor,
  screenPixels,
  type Pixels,
  type Rgba,
} from "./helpers";

const PINK = { r: 255, g: 59, b: 96 };
/** Una de las manchas del preset «Neón». */
const CYAN = { r: 0, g: 229, b: 255 };

/** Elige el nivel más alto de un ajuste de filtro (la última opción). */
const chooseHighestLevel = async (panel: Locator, name: string) => {
  const highest = panel
    .getByRole("radiogroup", { name })
    .getByRole("radio")
    .last();
  await highest.click();
  await expect(highest).toHaveAttribute("aria-checked", "true");
};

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

/** Dos capturas de la misma zona se ven distintas. */
const pixelsDiffer = (a: Pixels, b: Pixels) => {
  for (let y = 0; y < a.height; y += 2) {
    for (let x = 0; x < a.width; x += 2) {
      if (colorDistance(a.at(x, y), b.at(x, y)) > 6) return true;
    }
  }
  return false;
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

  test("sobre una foto, un color y un degradado dejan verla", async ({
    page,
  }) => {
    await openPhoto(page);
    const photo = await photoRect(page);
    // La foto es negra a la izquierda y blanca a la derecha.
    const contrast = async () =>
      colorDistance(
        await screenColor(page, pointIn(photo, 0.25, 0.5)),
        await screenColor(page, pointIn(photo, 0.75, 0.5))
      );
    const original = await contrast();

    await chooseBackdrop(page, "Color", "Color #ff3b60");
    await expectColorAt(page, pointIn(photo, 0.25, 0.5), isColorful);
    expect(await contrast()).toBeGreaterThan(original * 0.4);

    await chooseBackdrop(page, "Degradado");
    await expectColorAt(page, pointIn(photo, 0.25, 0.1), isColorful);
    expect(await contrast()).toBeGreaterThan(original * 0.2);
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

  test("tocar una parada abre su color en un globo, debajo de ella", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel.getByRole("radio", { name: "Degradado" }).click();

    const stop = panel.getByRole("slider", { name: "Parada 2" });
    await stop.scrollIntoViewIfNeeded();
    await stop.click();
    const popover = page.getByRole("dialog", { name: "Color de la parada 2" });
    await expect(popover).toBeVisible();
    const stopBox = await stop.boundingBox();
    const popoverBox = await popover.boundingBox();
    if (!stopBox || !popoverBox)
      throw new Error("No se ve la parada o el globo");
    // Debajo de la parada, o encima si no cabe; nunca tapándola.
    expect(
      popoverBox.y >= stopBox.y + stopBox.height ||
        popoverBox.y + popoverBox.height <= stopBox.y
    ).toBe(true);

    // Arrastrar en el área de color cambia la parada (también dentro de la
    // hoja del móvil, que es modal).
    const hex = popover.getByLabel("Hex");
    const before = await hex.inputValue();
    const area = await popover
      .locator(".react-colorful__saturation")
      .boundingBox();
    if (!area) throw new Error("No se ve el área de color");
    await page.mouse.click(
      area.x + area.width * 0.2,
      area.y + area.height * 0.8
    );
    await expect(hex).not.toHaveValue(before);

    // Escape cierra el globo, no el panel.
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(panel).toBeVisible();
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
    // La sección «Capa» ocupa el ancho del panel por dentro.
    const layerBox = await panel
      .getByRole("region", { name: "Capa" })
      .boundingBox();
    if (!previewBox || !layerBox) {
      throw new Error("No se ven la vista previa o la sección «Capa»");
    }
    expect(Math.abs(previewBox.x - layerBox.x)).toBeLessThan(2);
    expect(Math.abs(previewBox.width - layerBox.width)).toBeLessThan(2);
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

  test("manchas: arrastrar un color al principio lo pinta debajo de los demás, y «Deshacer» lo devuelve", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const panel = page.getByRole("dialog", { name: "Fondo" });
    const closePanel = async () => {
      await panel.getByRole("button", { name: "Cerrar" }).click();
      await expect(panel).toBeHidden();
      if (!isMobile) await page.mouse.move(2, 2);
    };
    await page.getByRole("button", { name: "Fondo" }).click();
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Degradado" })
      .click();
    await panel
      .getByRole("radiogroup", { name: "Forma" })
      .getByRole("radio", { name: "Manchas" })
      .click();
    await panel.getByRole("button", { name: "Atardecer" }).click();
    await expect(
      panel.getByText(/^Arrastra un color para cambiar el orden/)
    ).toBeVisible();
    await closePanel();

    // La última mancha de «Atardecer» es la crema de (0,35; 0,6): se pinta
    // encima de las demás. Al pasarla al principio, a su alrededor se ven
    // más las otras.
    const cream = pointIn(doc, 0.35, 0.6);
    const creamArea = {
      x: cream.x - 12,
      y: cream.y - 12,
      width: 24,
      height: 24,
    };
    const before = await screenPixels(page, creamArea);
    const differsFromBefore = async () =>
      pixelsDiffer(before, await screenPixels(page, creamArea));

    await page.getByRole("button", { name: "Fondo" }).click();
    const swatches = panel.getByRole("radio", { name: /^Mancha \d$/ });
    const swatchColors = () =>
      swatches.evaluateAll((items) =>
        items.map((item) =>
          (item as HTMLElement).style.getPropertyValue("--swatch-color")
        )
      );
    const colors = await swatchColors();
    await swatches.last().scrollIntoViewIfNeeded();
    const last = await swatches.last().boundingBox();
    const first = await swatches.first().boundingBox();
    if (!last || !first) throw new Error("No se ven las muestras");
    // En el móvil hay que mantenerla pulsada antes de arrastrarla.
    await drag(
      page,
      [pointIn(last, 0.5, 0.5), pointIn(first, 0.1, 0.5)],
      isMobile,
      { holdMs: 400 }
    );
    await expect
      .poll(swatchColors)
      .toEqual([colors[3], colors[0], colors[1], colors[2]]);
    await closePanel();
    await expect.poll(differsFromBefore).toBe(true);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect.poll(differsFromBefore).toBe(false);
  });

  test("manchas: el color que se arrastra solo se mueve en horizontal", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "El arrastre con el dedo pide mantener pulsado");
    await openBlankCanvas(page);
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await page.getByRole("button", { name: "Fondo" }).click();
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Degradado" })
      .click();
    await panel
      .getByRole("radiogroup", { name: "Forma" })
      .getByRole("radio", { name: "Manchas" })
      .click();
    await panel.getByRole("button", { name: "Atardecer" }).click();

    // La última, por su nombre: con `.last()`, al arrastrarla sería la de al
    // lado, que ocupa su sitio.
    const swatch = panel.getByRole("radio", { name: "Mancha 4" });
    await swatch.scrollIntoViewIfNeeded();
    // El panel cambia de alto al elegir Manchas: se espera a que la muestra
    // se quede quieta.
    const boxOf = async () => {
      const box = await swatch.boundingBox();
      if (!box) throw new Error("No se ve la muestra");
      return box;
    };
    let start = await boxOf();
    await expect
      .poll(async () => {
        const previous = start;
        start = await boxOf();
        return start.y === previous.y;
      })
      .toBe(true);

    const grip = pointIn(start, 0.5, 0.5);
    const toLeft = 33;
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    // Hacia la izquierda y bien abajo: solo sigue lo horizontal.
    await page.mouse.move(grip.x - toLeft, grip.y + 80, { steps: 10 });
    // La muestra sigue al puntero en el siguiente fotograma, no al instante.
    await expect
      .poll(async () => Math.abs((await boxOf()).x - (start.x - toLeft)))
      .toBeLessThan(1);
    const moved = await boxOf();
    await page.mouse.up();
    expect(Math.abs(moved.y - start.y)).toBeLessThan(1);
  });

  test("«Restablecer» pregunta y vuelve el preset elegido a como es", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const area = { ...pointIn(doc, 0.3, 0.3), width: 24, height: 24 };
    const panel = page.getByRole("dialog", { name: "Fondo" });
    const closePanel = async () => {
      await panel.getByRole("button", { name: "Cerrar" }).click();
      await expect(panel).toBeHidden();
      if (!isMobile) await page.mouse.move(2, 2);
    };
    await page.getByRole("button", { name: "Fondo" }).click();
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Degradado" })
      .click();
    await panel.getByRole("button", { name: "Océano" }).click();
    await closePanel();
    const initial = await screenPixels(page, area);
    const differsFromInitial = async () =>
      pixelsDiffer(initial, await screenPixels(page, area));

    // Se mueve la primera parada hasta la mitad: se ve en el lienzo (arriba a
    // la izquierda, fuera del panel).
    await page.getByRole("button", { name: "Fondo" }).click();
    const firstStop = panel.getByRole("slider", { name: "Parada 1" });
    await firstStop.focus();
    for (let step = 0; step < 5; step++)
      await firstStop.press("Shift+ArrowRight");
    await expect.poll(differsFromInitial).toBe(true);
    await panel.getByRole("button", { name: "Restablecer" }).click();
    const confirm = page.getByRole("alertdialog", {
      name: "¿Restablecer el degradado?",
    });
    await confirm.getByRole("button", { name: "Restablecer" }).click();
    await expect(confirm).toBeHidden();
    await closePanel();
    await expect.poll(differsFromInitial).toBe(false);
  });

  test("manchas animadas: el lienzo se mueve (en escritorio, con el panel abierto), y «Estático» lo para", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const strip = { x: doc.x, y: doc.y, width: doc.width, height: 60 };
    const panel = page.getByRole("dialog", { name: "Fondo" });
    const openPanel = async () => {
      await page.getByRole("button", { name: "Fondo" }).click();
      await expect(panel).toBeVisible();
    };
    // En el móvil, la hoja del panel tapa el documento: se mira el lienzo
    // con el panel cerrado. En escritorio va al lado y se mira con él abierto.
    const closePanelOnMobile = async () => {
      if (!isMobile) return;
      await panel.getByRole("button", { name: "Cerrar" }).click();
      await expect(panel).toBeHidden();
    };
    await openPanel();
    await panel.getByRole("radio", { name: "Degradado" }).click();
    await panel
      .getByRole("radiogroup", { name: "Forma" })
      .getByRole("radio", { name: "Manchas" })
      .click();
    await panel.getByRole("button", { name: "Neón" }).click();
    const movement = panel.getByRole("radiogroup", { name: "Movimiento" });
    await movement.getByRole("radio", { name: "Animado" }).click();
    await expect(
      panel.getByRole("slider", { name: "Velocidad" }).first()
    ).toBeVisible();
    await expect(
      panel.getByText("el degradado animado solo se ve en el lienzo", {
        exact: false,
      })
    ).toBeVisible();
    await closePanelOnMobile();

    const before = await screenPixels(page, strip);
    await expect
      .poll(async () => pixelsDiffer(before, await screenPixels(page, strip)))
      .toBe(true);

    if (isMobile) await openPanel();
    await movement.getByRole("radio", { name: "Estático" }).click();
    await expect(panel.getByRole("slider", { name: "Velocidad" })).toHaveCount(
      0
    );
    await expect(
      panel.getByText("el degradado animado solo se ve en el lienzo", {
        exact: false,
      })
    ).toHaveCount(0);
    await closePanelOnMobile();
    // Lo que tarde en pintarse el cambio; después, quieto.
    await page.waitForTimeout(200);
    const still = await screenPixels(page, strip);
    await page.waitForTimeout(500);
    expect(pixelsDiffer(still, await screenPixels(page, strip))).toBe(false);
  });

  test("un lienzo con manchas animadas se exporta como un video en el que se mueven", async ({
    page,
    isMobile,
  }) => {
    // Componer y codificar 900 fotogramas tarda más que un test normal.
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel.getByRole("radio", { name: "Degradado" }).click();
    await panel
      .getByRole("radiogroup", { name: "Forma" })
      .getByRole("radio", { name: "Manchas" })
      .click();
    await panel.getByRole("button", { name: "Neón" }).click();
    await panel
      .getByRole("radiogroup", { name: "Movimiento" })
      .getByRole("radio", { name: "Animado" })
      .click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    // Sin GIFs ni stickers, el diálogo ya ofrece el video.
    const { bytes } = await exportVideo(page, isMobile);
    const grid = Array.from({ length: 25 }, (_, index) => ({
      x: 108 + (index % 5) * 216,
      y: 108 + Math.floor(index / 5) * 216,
    }));
    const { duration, colors } = await readVideo(page, bytes, {
      times: [1, 8],
      points: grid,
    });
    expect(duration).toBeCloseTo(15, 0);
    // Se ven las manchas (no un fondo blanco o vacío)…
    expect(colors[0].some(isColorful)).toBe(true);
    // …y en otro momento están en otro sitio.
    const moved = Math.max(
      ...grid.map((_, index) =>
        colorDistance(colors[0][index], colors[1][index])
      )
    );
    expect(moved).toBeGreaterThan(40);
  });

  test("filtros: «Ojo de pez» oscurece las esquinas de la foto, también al exportar", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openPhoto(page);
    // La foto es blanca a la derecha; la esquina queda fuera de la lente.
    const corner = pointIn(await photoRect(page), 0.97, 0.04);
    await expectColorAt(page, corner, isWhite);

    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Filtros" })
      .click();
    await panel
      .getByRole("radiogroup", { name: "Filtros" })
      .getByRole("radio", { name: "Ojo de pez" })
      .click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expectColorAt(page, corner, isDark);

    // Igual en la imagen exportada (400 × 300).
    const { bytes } = await exportImage(page, isMobile);
    const exported = await readPng(page, bytes, {
      x: 392,
      y: 4,
      width: 1,
      height: 1,
    });
    expect(isDark(exported.at(0, 0))).toBe(true);
  });

  // Los ajustes que se llevan al máximo, para que siempre haya algo sobre la foto.
  for (const { name: filterName, levels } of [
    { name: "Burbujas", levels: ["Cantidad", "Tamaño"] },
    { name: "Luces difusas", levels: ["Cantidad", "Tamaño"] },
    { name: "Lluvia", levels: ["Cantidad"] },
    { name: "Nubes", levels: ["Cantidad"] },
  ]) {
    test(`filtros: «${filterName}» se mueve y, en pausa, se queda quieto`, async ({
      page,
    }) => {
      // En la CI no hay GPU: el WebGL se pinta en la CPU y un filtro animado
      // la ocupa casi entera. Cada paso va lento y 30 s no bastan.
      test.slow();
      await openPhoto(page);
      const photo = await photoRect(page);
      const panel = page.getByRole("dialog", { name: "Fondo" });
      const openFilters = async () => {
        await page.getByRole("button", { name: "Fondo" }).click();
        await panel
          .getByRole("radiogroup", { name: "Tipo de fondo" })
          .getByRole("radio", { name: "Filtros" })
          .click();
      };
      const closePanel = async () => {
        await panel.getByRole("button", { name: "Cerrar" }).click();
        await expect(panel).toBeHidden();
      };

      await openFilters();
      await panel.getByRole("radio", { name: filterName }).click();
      for (const name of levels) await chooseHighestLevel(panel, name);
      await closePanel();

      const first = await screenPixels(page, photo);
      await expect
        .poll(async () => pixelsDiffer(first, await screenPixels(page, photo)))
        .toBe(true);

      await openFilters();
      await panel.getByRole("button", { name: "Pausar", exact: true }).click();
      await closePanel();
      const paused = await screenPixels(page, photo);
      await page.waitForTimeout(500);
      expect(pixelsDiffer(paused, await screenPixels(page, photo))).toBe(false);
    });
  }

  test("filtros (móvil): con la hoja abierta, un filtro animado se queda quieto; al cerrarla, se mueve", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "En escritorio se mueve con el panel abierto");
    await openPhoto(page);
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await page.getByRole("button", { name: "Fondo" }).click();
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Filtros" })
      .click();
    await panel.getByRole("radio", { name: "Burbujas, animado" }).click();
    await chooseHighestLevel(panel, "Cantidad");
    // No está en pausa: el botón sigue en «Pausar».
    await expect(
      panel.getByRole("button", { name: "Pausar", exact: true })
    ).toBeVisible();
    // La hoja tapa casi todo el lienzo: se leen los píxeles de la capa de
    // fondo (la primera del lienzo de Konva), no los de la pantalla.
    const backdropSample = () =>
      page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>(
          ".konvajs-content canvas"
        );
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) throw new Error("Sin lienzo");
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        return Array.from(data.filter((_, index) => index % 97 === 0));
      });
    const whileOpen = await backdropSample();
    await page.waitForTimeout(1000);
    expect(await backdropSample()).toEqual(whileOpen);

    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect.poll(backdropSample).not.toEqual(whileOpen);
  });

  test("filtros: «Luces difusas» pinta las luces con los colores elegidos", async ({
    page,
  }) => {
    // Va lento sin GPU, como los de «se mueve y, en pausa, se queda quieto».
    test.slow();
    await openPhoto(page);
    const photo = await photoRect(page);
    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Filtros" })
      .click();
    await panel.getByRole("radio", { name: "Luces difusas" }).click();
    // Muchas, grandes y sobre negro: solo se ve el color de las luces.
    for (const name of ["Cantidad", "Tamaño", "Oscurecer la foto"]) {
      await chooseHighestLevel(panel, name);
    }
    for (const index of [1, 2, 3, 4]) {
      await panel.getByRole("button", { name: `Color ${index}` }).click();
      const popover = page.getByRole("dialog", { name: `Color ${index}` });
      await popover.getByLabel("Hex").fill("ff0000");
      await page.keyboard.press("Escape");
      await expect(popover).toBeHidden();
    }
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    // Las barras de la app (grises) pueden quedar encima de la foto: solo
    // cuentan los píxeles con color.
    const countColors = async () => {
      const pixels = await screenPixels(page, photo);
      let red = 0;
      let other = 0;
      for (let y = 0; y < pixels.height; y++) {
        for (let x = 0; x < pixels.width; x++) {
          const { r, g, b } = pixels.at(x, y);
          if (r > g + 80 && r > b + 80) red++;
          else if (g > r + 40 || b > r + 40) other++;
        }
      }
      return { hasRed: red > 0, other };
    };
    await expect.poll(countColors).toEqual({ hasRed: true, other: 0 });
  });

  test("filtros: «Comparar» muestra la foto original a la izquierda de la línea, que se arrastra", async ({
    page,
    isMobile,
  }) => {
    await openPhoto(page);
    const photo = await photoRect(page);
    // En la mitad blanca de la foto, a la derecha del centro.
    const point = pointIn(photo, 0.6, 0.5);

    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel
      .getByRole("radiogroup", { name: "Tipo de fondo" })
      .getByRole("radio", { name: "Filtros" })
      .click();
    await panel.getByRole("radio", { name: "Lápiz" }).click();
    // El papel del lápiz no es blanco del todo.
    await expectColorAt(page, point, (color) => !isWhite(color));

    // En el móvil la hoja se aparta y solo queda el botón (fuera del diálogo
    // para el lector de pantalla, por eso se busca en la página).
    const compare = page.getByRole("button", { name: "Comparar" });
    await compare.click();
    await expect(page.getByText("Original", { exact: true })).toBeVisible();
    // La línea empieza en el centro: el punto sigue con el filtro.
    await expectColorAt(page, point, (color) => !isWhite(color));

    // Se arrastra desde cualquier punto de la foto.
    await drag(
      page,
      [pointIn(photo, 0.3, 0.7), pointIn(photo, 0.7, 0.7)],
      isMobile
    );
    await expectColorAt(page, point, isWhite);

    await compare.click();
    await expect(page.getByText("Original", { exact: true })).toBeHidden();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expectColorAt(page, point, (color) => !isWhite(color));
  });

  test("al arrastrar «Opacidad», solo se ve el slider hasta soltarlo", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel.getByRole("radio", { name: "Degradado" }).click();

    // Fuera del panel: mientras se arrastra, el panel no está a la vista (ni
    // en el árbol de accesibilidad), pero el slider sí.
    const thumb = page.getByRole("slider", { name: "Opacidad" });
    await thumb.scrollIntoViewIfNeeded();
    const box = await thumb.boundingBox();
    if (!box) throw new Error("No se ve el slider de la opacidad");
    const panelElement = await panel.elementHandle();
    if (!panelElement) throw new Error("No se encuentra el panel");
    const panelVisibility = () =>
      panelElement.evaluate((element) => getComputedStyle(element).visibility);
    const start = pointIn(box, 0.5, 0.5);

    await drag(page, [start, { x: start.x - 60, y: start.y }], isMobile, {
      beforeRelease: async () => {
        await expect.poll(panelVisibility).toBe("hidden");
        await expect(thumb).toBeVisible();
        await expect(page.getByText("Opacidad", { exact: true })).toBeVisible();
      },
    });
    await expect.poll(panelVisibility).toBe("visible");
    // El arrastre cambió la opacidad aunque el panel no se viera.
    await expect(thumb).not.toHaveAttribute("aria-valuenow", "100");
  });

  test("dos arrastres seguidos de «Opacidad» son dos pasos: «Deshacer» quita solo el último", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await page.getByRole("button", { name: "Fondo" }).click();
    await panel.getByRole("radio", { name: "Degradado" }).click();
    const thumb = page.getByRole("slider", { name: "Opacidad" });
    const dragThumbLeft = async () => {
      await thumb.scrollIntoViewIfNeeded();
      const box = await thumb.boundingBox();
      if (!box) throw new Error("No se ve el slider de la opacidad");
      const start = pointIn(box, 0.5, 0.5);
      await drag(page, [start, { x: start.x - 40, y: start.y }], isMobile);
    };
    const opacity = () => thumb.getAttribute("aria-valuenow");

    await dragThumbLeft();
    const afterFirstDrag = await opacity();
    expect(afterFirstDrag).not.toBe("100");
    await dragThumbLeft();
    expect(await opacity()).not.toBe(afterFirstDrag);

    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await page.getByRole("button", { name: "Deshacer" }).click();
    await page.getByRole("button", { name: "Fondo" }).click();
    await expect(thumb).toHaveAttribute("aria-valuenow", afterFirstDrag ?? "");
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
