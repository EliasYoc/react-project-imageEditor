import { expect, test, type Page } from "@playwright/test";
import {
  PHOTO,
  chooseBrush,
  colorDistance,
  documentRect,
  drag,
  expectColorAt,
  exportImage,
  fakeShareSheet,
  fittedCenter,
  isDark,
  isWhite,
  openBlankCanvas,
  openPhoto,
  photoRect,
  pointIn,
  readPng,
  screenColor,
  screenPixels,
  type Pixels,
  type Point,
  type Rect,
} from "./helpers";

/**
 * Arrastra y aparta el ratón del lienzo: en escritorio, el círculo que marca
 * el tamaño del pincel se queda donde acabó el trazo y saldría en los píxeles
 * que se leen después.
 */
async function stroke(
  page: Page,
  points: Point[],
  isMobile: boolean,
  options?: Parameters<typeof drag>[3]
) {
  await drag(page, points, isMobile, options);
  if (!isMobile) await page.mouse.move(0, 0);
}

/** Una fila de píxeles de la pantalla, centrada en `center`. */
const screenRow = (page: Page, center: Point, halfWidth: number) =>
  screenPixels(page, {
    x: Math.round(center.x) - halfWidth,
    y: Math.round(center.y),
    width: halfWidth * 2 + 1,
    height: 1,
  });

/** Cuántos tramos oscuros (separados por blanco) hay en una fila. */
const darkRuns = (row: Pixels) => {
  let runs = 0;
  let inRun = false;
  for (let x = 0; x < row.width; x++) {
    const dark = isDark(row.at(x, 0));
    if (dark && !inRun) runs++;
    if (dark) inRun = true;
    else if (isWhite(row.at(x, 0))) inRun = false;
  }
  return runs;
};

/**
 * Cuántos píxeles de una fila son grises: ni negros ni blancos. En un borde
 * nítido entre negro y blanco casi no hay; desenfocado, hay muchos.
 */
const grayPixels = (row: Pixels) => {
  let count = 0;
  for (let x = 0; x < row.width; x++) {
    const color = row.at(x, 0);
    if (!isDark(color) && !isWhite(color)) count++;
  }
  return count;
};

test.describe("Pincel de formas", () => {
  test("deja figuras separadas y se puede elegir la figura", async ({
    page,
    isMobile,
  }) => {
    // Lienzo del tamaño de la pantalla: las figuras se ven a su tamaño.
    await openBlankCanvas(page, "Pantalla");
    const doc = await documentRect(page);

    await page.getByRole("button", { name: "Pincel: Pluma" }).click();
    const library = page.getByRole("dialog", { name: "Pinceles" });
    await library
      .getByRole("button", { name: "Más opciones de Formas" })
      .click();
    await expect(
      page.getByRole("menuitemradio", { name: "Círculos" })
    ).toHaveAttribute("aria-checked", "true");
    await page.getByRole("menuitemradio", { name: "Cuadrados" }).click();
    // Elegir una figura activa el pincel y deja la biblioteca abierta.
    await expect(
      library.getByRole("button", { name: "Formas", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await library
      .getByRole("button", { name: "Más opciones de Formas" })
      .click();
    await expect(
      page.getByRole("menuitemradio", { name: "Cuadrados" })
    ).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press("Escape");
    await library.getByRole("button", { name: "Cerrar" }).click();
    await expect(library).toBeHidden();

    const middle = pointIn(doc, 0.5, 0.5);
    const halfWidth = Math.floor(doc.width * 0.4);
    await stroke(
      page,
      [pointIn(doc, 0.15, 0.5), pointIn(doc, 0.85, 0.5)],
      isMobile
    );
    // Una línea continua sería un solo tramo oscuro.
    await expect
      .poll(async () => darkRuns(await screenRow(page, middle, halfWidth)))
      .toBeGreaterThanOrEqual(4);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect
      .poll(async () => darkRuns(await screenRow(page, middle, halfWidth)))
      .toBe(0);
    await page.getByRole("button", { name: "Rehacer" }).click();
    await expect
      .poll(async () => darkRuns(await screenRow(page, middle, halfWidth)))
      .toBeGreaterThanOrEqual(4);
  });
});

test.describe("Desenfoque", () => {
  test("desenfoca la foto, también al exportar, y el borrador lo quita", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openPhoto(page);

    // La foto es negra a la izquierda y blanca a la derecha: el borde entre
    // las dos mitades pasa por el centro del documento.
    const center = await fittedCenter(page);
    const edge = () => screenRow(page, center, 30);
    const across = [
      { x: center.x - 70, y: center.y },
      { x: center.x + 70, y: center.y },
    ];
    await expect.poll(async () => grayPixels(await edge())).toBeLessThan(3);

    await chooseBrush(page, "Desenfoque");
    await stroke(page, across, isMobile);
    await expect.poll(async () => grayPixels(await edge())).toBeGreaterThan(5);

    // Igual en la imagen exportada (400 × 300; el borde está en x = 200).
    const { bytes } = await exportImage(page, isMobile);
    const exported = await readPng(page, bytes, {
      x: 170,
      y: 150,
      width: 61,
      height: 1,
    });
    expect(grayPixels(exported)).toBeGreaterThan(5);
    // Fuera del trazo (más arriba) la foto sigue nítida.
    const untouched = await readPng(page, bytes, {
      x: 170,
      y: 20,
      width: 61,
      height: 1,
    });
    expect(grayPixels(untouched)).toBeLessThan(3);

    // El borrador quita el desenfoque: el borde vuelve a ser nítido.
    await page.getByRole("button", { name: "Borrador: Borrador duro" }).click();
    await stroke(page, across, isMobile);
    await expect.poll(async () => grayPixels(await edge())).toBeLessThan(3);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect.poll(async () => grayPixels(await edge())).toBeGreaterThan(5);
  });

  test("sobre un color en «Multiplicar», lo desenfocado lleva el mismo tinte, también al exportar", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openPhoto(page);
    const photo = await photoRect(page);

    await page.getByRole("button", { name: "Fondo" }).click();
    const panel = page.getByRole("dialog", { name: "Fondo" });
    await panel.getByRole("radio", { name: "Color" }).click();
    await panel.getByRole("button", { name: "Color #ff3b60" }).click();
    await panel.getByLabel("Modo de fusión").selectOption("multiply");
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    await chooseBrush(page, "Desenfoque");
    await stroke(
      page,
      [pointIn(photo, 0.3, 0.5), pointIn(photo, 0.7, 0.5)],
      isMobile
    );

    /** Una fila de la foto, de lado a lado del borde, a la altura `fy`. */
    const rowAt = (rect: Rect, fy: number): Rect => ({
      x: Math.round(rect.x + rect.width * 0.38),
      y: Math.round(rect.y + rect.height * fy),
      width: Math.round(rect.width * 0.24),
      height: 1,
    });
    // Arriba, fuera del trazo, está el color de referencia. «Multiplicar»
    // tiñe el lado blanco y deja negro el negro; en modo normal, el negro
    // también se teñiría.
    const expectSameTint = (blurred: Pixels, sharp: Pixels) => {
      const right = sharp.width - 1;
      expect(isDark(sharp.at(0, 0))).toBe(true);
      expect(isWhite(sharp.at(right, 0))).toBe(false);
      for (const x of [0, right]) {
        expect(colorDistance(blurred.at(x, 0), sharp.at(x, 0))).toBeLessThan(8);
      }
    };
    /** Píxeles que no son ni del color de un lado ni del del otro. */
    const mixedPixels = (row: Pixels) =>
      Array.from({ length: row.width }, (_, x) => row.at(x, 0)).filter(
        (color) =>
          colorDistance(color, row.at(0, 0)) > 20 &&
          colorDistance(color, row.at(row.width - 1, 0)) > 20
      ).length;

    await expect
      .poll(async () =>
        mixedPixels(await screenPixels(page, rowAt(photo, 0.5)))
      )
      .toBeGreaterThan(5);
    expectSameTint(
      await screenPixels(page, rowAt(photo, 0.5)),
      await screenPixels(page, rowAt(photo, 0.1))
    );

    const { bytes } = await exportImage(page, isMobile);
    const whole = { x: 0, y: 0, width: PHOTO.width, height: PHOTO.height };
    const exported = await readPng(page, bytes, rowAt(whole, 0.5));
    expect(mixedPixels(exported)).toBeGreaterThan(5);
    expectSameTint(exported, await readPng(page, bytes, rowAt(whole, 0.1)));
  });

  test("desenfoca también lo ya pintado", async ({ page, isMobile }) => {
    await openBlankCanvas(page, "Pantalla");
    const doc = await documentRect(page);

    // Una raya vertical gruesa y de bordes nítidos.
    await chooseBrush(page, "Marcador");
    await stroke(
      page,
      [pointIn(doc, 0.5, 0.25), pointIn(doc, 0.5, 0.75)],
      isMobile
    );
    const middle = pointIn(doc, 0.5, 0.5);
    const line = () => screenRow(page, middle, 60);
    await expect.poll(async () => darkRuns(await line())).toBe(1);
    const sharp = grayPixels(await line());
    expect(sharp).toBeLessThan(8);

    await chooseBrush(page, "Desenfoque");
    await stroke(
      page,
      [pointIn(doc, 0.3, 0.5), pointIn(doc, 0.7, 0.5)],
      isMobile
    );
    await expect
      .poll(async () => grayPixels(await line()))
      .toBeGreaterThan(sharp + 8);
    // Fuera del trazo de desenfoque, la raya sigue nítida.
    const above = await screenRow(page, pointIn(doc, 0.5, 0.3), 60);
    expect(grayPixels(above)).toBeLessThan(8);
  });
});

/** Lo oscuro de cada píxel pintado (no blanco) de una fila, de 0 a 255. */
const paintedTones = (row: Pixels) => {
  const tones: number[] = [];
  for (let x = 0; x < row.width; x++) {
    const pixel = row.at(x, 0);
    if (!isWhite(pixel)) tones.push(255 - (pixel.r + pixel.g + pixel.b) / 3);
  }
  return tones;
};

/**
 * Cuánto varía el tono de lo pintado en una fila (su desviación típica): con
 * el grano del papel, mucho; un trazo liso, casi nada.
 */
const toneSpread = (row: Pixels) => {
  const tones = paintedTones(row);
  if (tones.length === 0) return 0;
  const mean = tones.reduce((sum, tone) => sum + tone, 0) / tones.length;
  const squares = tones.reduce((sum, tone) => sum + (tone - mean) ** 2, 0);
  return Math.sqrt(squares / tones.length);
};

/** Lo oscura que es una fila, de media (0 = blanca). */
const meanDarkness = (row: Pixels) =>
  paintedTones(row).reduce((sum, tone) => sum + tone, 0) / row.width;

test("al abrir la biblioteca se descargan los papeles de Grafito y Acuarela", async ({
  page,
}) => {
  await openBlankCanvas(page, "Pantalla");
  // Solo las imágenes: no se descargan antes de abrir la biblioteca.
  const waitForPaper = (name: string) =>
    page.waitForResponse(
      (response) =>
        response.request().resourceType() === "image" &&
        new RegExp(`/${name}-paper-[\\w-]+\\.webp$`).test(
          new URL(response.url()).pathname
        )
    );
  const papers = [waitForPaper("graphite"), waitForPaper("watercolor")];
  await chooseBrush(page, "Grafito", "Realistas");
  for (const paper of await Promise.all(papers)) expect(paper.ok()).toBe(true);
});

/**
 * Un pincel más grueso que el de serie: la línea saldría de 2 o 3 píxeles.
 * `documentRect` se mide antes: un momento después de cambiar el tamaño, el
 * círculo del pincel sigue en el centro del lienzo.
 */
const enlargeBrush = async (page: Page, defaultSize: string) => {
  const slider = page.getByRole("slider", { name: "Tamaño del pincel" });
  for (let press = 0; press < 5; press++) await page.keyboard.press("]");
  await expect(slider).not.toHaveAttribute("aria-valuetext", defaultSize);
};

test.describe("Grafito", () => {
  test("pinta con el grano del papel y se puede deshacer", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page, "Pantalla");
    const doc = await documentRect(page);
    await chooseBrush(page, "Grafito", "Realistas");
    await enlargeBrush(page, "8 px");
    const middle = pointIn(doc, 0.5, 0.5);
    const line = () => screenRow(page, middle, Math.floor(doc.width * 0.3));
    await stroke(
      page,
      [pointIn(doc, 0.15, 0.5), pointIn(doc, 0.85, 0.5)],
      isMobile
    );
    // El papel asoma entre el grafito: el tono de la línea no es liso.
    await expect.poll(async () => toneSpread(await line())).toBeGreaterThan(12);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect.poll(async () => paintedTones(await line()).length).toBe(0);
  });
});

test.describe("Spray", () => {
  test("sigue soltando pintura mientras se mantiene pulsado", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page, "Pantalla");
    await chooseBrush(page, "Spray");
    const doc = await documentRect(page);
    const quick = pointIn(doc, 0.3, 0.5);
    const held = pointIn(doc, 0.7, 0.5);
    /** Todo el centro de la mancha: las gotas caen al azar. */
    const paintAt = (point: Point) => meanDarknessAround(page, point, 15);
    await stroke(page, [quick], isMobile);
    await stroke(page, [held], isMobile, { holdMs: 1000 });

    await expect.poll(() => paintAt(held)).toBeGreaterThan(100);
    const painted = await paintAt(held);
    // Unas 25 salpicaduras contra las 1 o 2 de un toque; con el equipo muy
    // ocupado, un toque puede durar bastante más.
    expect(painted).toBeGreaterThan(1.3 * (await paintAt(quick)));

    // Es parte del trazo: se deshace y se rehace con él.
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect.poll(() => paintAt(held)).toBe(0);
    await page.getByRole("button", { name: "Rehacer" }).click();
    await expect.poll(() => paintAt(held)).toBe(painted);
  });
});

test.describe("Lápiz", () => {
  // Con el Lápiz y no con Grafito: el tono de este depende de la velocidad del
  // ratón, y la de la prueba, de lo ocupado que esté el equipo.
  test("repasar dentro del mismo trazo oscurece", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page, "Pantalla");
    const doc = await documentRect(page);
    await chooseBrush(page, "Lápiz");
    await enlargeBrush(page, "6 px");
    const halfWidth = Math.floor(doc.width * 0.2);
    const once = pointIn(doc, 0.5, 0.35);
    const twice = pointIn(doc, 0.5, 0.65);
    // Una pasada, y otra que va y vuelve por la misma línea sin soltar.
    await stroke(
      page,
      [pointIn(doc, 0.15, 0.35), pointIn(doc, 0.85, 0.35)],
      isMobile
    );
    await stroke(
      page,
      [
        pointIn(doc, 0.15, 0.65),
        pointIn(doc, 0.85, 0.65),
        pointIn(doc, 0.15, 0.65),
      ],
      isMobile
    );
    await expect
      .poll(async () => meanDarkness(await screenRow(page, once, halfWidth)))
      .toBeGreaterThan(10);
    const darknessOnce = meanDarkness(await screenRow(page, once, halfWidth));
    const darknessTwice = meanDarkness(await screenRow(page, twice, halfWidth));
    // La segunda pasada llena más el papel: sale un 33 % más oscura.
    expect(darknessTwice).toBeGreaterThan(darknessOnce * 1.2);
  });
});

/**
 * Lo oscura que se ve, de media, una zona cuadrada (0 = blanca): hasta `reach`
 * píxeles a cada lado del centro.
 */
const meanDarknessAround = async (
  page: Page,
  { x, y }: Point,
  reach: number = 4
) => {
  const area = await screenPixels(page, {
    x: Math.round(x) - reach,
    y: Math.round(y) - reach,
    width: 2 * reach + 1,
    height: 2 * reach + 1,
  });
  let total = 0;
  for (let row = 0; row < area.height; row++) {
    for (let column = 0; column < area.width; column++) {
      const { r, g, b } = area.at(column, row);
      total += 255 - (r + g + b) / 3;
    }
  }
  return total / (area.width * area.height);
};

test.describe("Acuarela", () => {
  test.beforeEach(async ({ page }) => {
    await openBlankCanvas(page, "Pantalla");
    await chooseBrush(page, "Acuarela", "Realistas");
  });

  test("es transparente: donde se cruzan dos trazos se oscurece, y se puede deshacer", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const alone = pointIn(doc, 0.3, 0.5);
    const crossing = pointIn(doc, 0.5, 0.5);
    await stroke(
      page,
      [pointIn(doc, 0.15, 0.5), pointIn(doc, 0.85, 0.5)],
      isMobile
    );
    await expect
      .poll(() => meanDarknessAround(page, alone))
      .toBeGreaterThan(20);
    const once = await meanDarknessAround(page, crossing);
    // Deja ver el blanco de debajo: no tapa del todo.
    expect(once).toBeLessThan(230);

    await stroke(
      page,
      [pointIn(doc, 0.5, 0.2), pointIn(doc, 0.5, 0.8)],
      isMobile
    );
    await expect
      .poll(() => meanDarknessAround(page, crossing))
      .toBeGreaterThan(once * 1.2);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect
      .poll(() => meanDarknessAround(page, crossing))
      .toBeLessThan(once * 1.1);
  });

  test("un toque sin arrastrar deja una mancha", async ({ page, isMobile }) => {
    const doc = await documentRect(page);
    const center = pointIn(doc, 0.5, 0.5);
    await stroke(page, [center], isMobile);
    await expect
      .poll(() => meanDarknessAround(page, center))
      .toBeGreaterThan(20);
  });
});

/**
 * Cuánto mide de ancho lo pintado en cada fila de una zona que cruza una
 * línea vertical: del primer píxel con algo de pintura al último (el papel en
 * blanco no pasa de 2 de oscuro).
 */
const paintedWidths = (area: Pixels) =>
  Array.from({ length: area.height }, (_, y) => {
    const painted: number[] = [];
    for (let x = 0; x < area.width; x++) {
      const { r, g, b } = area.at(x, y);
      if (255 - (r + g + b) / 3 > 2) painted.push(x);
    }
    return painted[painted.length - 1] - painted[0] + 1;
  });

test.describe("Acuarela húmeda", () => {
  test("su borde es liso: el ancho de la línea no salta de una fila a otra, y el de la Acuarela sí", async ({
    page,
    isMobile,
  }) => {
    test.skip(
      isMobile,
      "En el móvil la línea sale de pocos píxeles: su borde no se puede medir"
    );
    await openBlankCanvas(page, "Pantalla");
    const doc = await documentRect(page);
    /**
     * El mayor salto de ancho entre dos filas a 10 px de una línea vertical en
     * x. No sirve comparar toda la línea: su ancho también cambia, poco a
     * poco, con la velocidad del ratón.
     */
    const widthJumpOfLineAt = async (x: number) => {
      await stroke(
        page,
        [pointIn(doc, x, 0.15), pointIn(doc, x, 0.85)],
        isMobile
      );
      const center = pointIn(doc, x, 0.5);
      await expect
        .poll(() => meanDarknessAround(page, center))
        .toBeGreaterThan(20);
      const widths = paintedWidths(
        await screenPixels(page, {
          x: Math.round(center.x) - 40,
          y: Math.round(center.y) - 100,
          width: 80,
          height: 200,
        })
      );
      return Math.max(
        ...widths.slice(10).map((width, i) => Math.abs(width - widths[i]))
      );
    };
    await chooseBrush(page, "Acuarela", "Realistas");
    expect(await widthJumpOfLineAt(0.3)).toBeGreaterThanOrEqual(4);
    await chooseBrush(page, "Acuarela húmeda", "Realistas");
    // Del tamaño de la Acuarela (16 × 1,25⁴ ≈ 40 px).
    for (let press = 0; press < 4; press++) await page.keyboard.press("]");
    // Uno por lado: el redondeo a píxeles de la pantalla.
    expect(await widthJumpOfLineAt(0.7)).toBeLessThanOrEqual(2);
  });
});

/** Elige una de las muestras del selector de color del pincel y lo cierra. */
async function chooseColor(page: Page, hex: string, isMobile: boolean) {
  await page.getByRole("button", { name: "Color del pincel" }).click();
  const picker = page.getByRole("dialog", { name: "Color del pincel" });
  await picker.getByRole("button", { name: `Color ${hex}` }).click();
  if (isMobile) await picker.getByRole("button", { name: "Cerrar" }).click();
  else await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
}

/** Zigzag que rellena la franja del documento entre `top` y `bottom` (0–1). */
const bandPoints = (doc: Rect, top: number, bottom: number) => {
  const points: Point[] = [];
  for (let row = 0; top + row * 0.01 <= bottom + 1e-9; row++) {
    const [from, to] = row % 2 ? [0.8, 0.2] : [0.2, 0.8];
    points.push(
      pointIn(doc, from, top + row * 0.01),
      pointIn(doc, to, top + row * 0.01)
    );
  }
  return points;
};

/** El amarillo de las muestras (#ffcc00). */
const isYellow = ({ r, g, b }: { r: number; g: number; b: number }) =>
  r > 220 && g > 170 && b < 60;

/** Espera a que el navegador pinte dos frames (Konva pinta en el siguiente). */
const nextFrames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );

/** La mayor diferencia de color entre dos columnas de píxeles iguales de alto. */
const largestColorChange = (before: Pixels, after: Pixels) => {
  let largest = 0;
  for (let y = 0; y < before.height; y++) {
    largest = Math.max(largest, colorDistance(before.at(0, y), after.at(0, y)));
  }
  return largest;
};

test.describe("Mezclar con agua", () => {
  test("«Rellenar» está desactivado y no rellena", async ({ page }) => {
    await openBlankCanvas(page, "Pantalla");
    const doc = await documentRect(page);
    await chooseBrush(page, "Mezclar con agua", "Realistas");
    const fill = page.getByRole("button", {
      name: "Rellenar no funciona con Mezclar con agua",
    });
    await expect(fill).toHaveAttribute("aria-disabled", "true");
    await fill.click({ force: true });
    await nextFrames(page);
    await expectColorAt(page, pointIn(doc, 0.5, 0.5), isWhite);
  });

  test("arrastra un color dentro del otro; al soltar queda como se veía, y deshacer lo quita", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page, "Pantalla");
    const doc = await documentRect(page);
    // El lienzo, negro con «Rellenar» (es más rápido que pintarlo), y una
    // franja amarilla de Marcador encima.
    await chooseBrush(page, "Marcador");
    await page.getByRole("button", { name: "Rellenar el lienzo" }).click();
    await chooseColor(page, "#ffcc00", isMobile);
    await stroke(page, bandPoints(doc, 0.45, 0.52), isMobile);

    // Dónde empieza el amarillo en la columna por la que pasará el mezclador.
    const top = pointIn(doc, 0.5, 0.3);
    await expectColorAt(page, pointIn(doc, 0.5, 0.49), isYellow);
    const column = await screenPixels(page, {
      x: top.x,
      y: top.y,
      width: 1,
      height: Math.round(doc.height * 0.3),
    });
    let edge = 0;
    while (edge < column.height && isDark(column.at(0, edge))) edge++;
    const edgeY = top.y + edge;
    const inStroke = { x: top.x, y: edgeY + 8 };
    const aside = { x: pointIn(doc, 0.3, 0).x, y: edgeY + 8 };
    await expectColorAt(page, inStroke, isYellow);

    // El mezclador baja del negro al amarillo. Se mira una columna del borde
    // entre los dos colores mientras se arrastra (antes de soltar).
    await chooseBrush(page, "Mezclar con agua", "Realistas");
    const window: Rect = { x: top.x, y: edgeY - 15, width: 1, height: 40 };
    let live: Pixels | null = null;
    await drag(
      page,
      [pointIn(doc, 0.5, 0.34), pointIn(doc, 0.5, 0.5)],
      isMobile,
      {
        beforeRelease: async () => {
          await expect
            .poll(async () => isYellow(await screenColor(page, inStroke)))
            .toBe(false);
          live = await screenPixels(page, window);
        },
      }
    );
    if (!isMobile) await page.mouse.move(0, 0);
    await nextFrames(page);

    // El negro arrastrado oscurece el amarillo; al lado del trazo, no.
    expect(isYellow(await screenColor(page, inStroke))).toBe(false);
    await expectColorAt(page, aside, isYellow);
    // Al soltar, la capa repite la mezcla: queda igual que en vivo.
    if (!live) throw new Error("No se leyó el trazo en vivo");
    expect(
      largestColorChange(live, await screenPixels(page, window))
    ).toBeLessThanOrEqual(3);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expectColorAt(page, inStroke, isYellow);
  });
});
