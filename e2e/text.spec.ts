import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  countPixels,
  documentRect,
  drag,
  exportImage,
  exportVideo,
  fakeKeyboard,
  fakeShareSheet,
  isColorful,
  isDark,
  isWhite,
  openBlankCanvas,
  openPhoto,
  photoRect,
  pinch,
  pointIn,
  readPng,
  readVideo,
  screenColor,
  screenPixels,
  setKeyboardHeight,
  stageRect,
  tapAt,
  zoomToMax,
  type Point,
  type Rect,
  type Rgba,
} from "./helpers";

const isLight = ({ r, g, b }: Rgba) => r > 200 && g > 200 && b > 200;

/**
 * La caja de los textos de `openNewText`: negra. Las letras (blancas) y el
 * lienzo, con o sin la capa que lo oscurece mientras se escribe, quedan fuera.
 */
const isBox = isDark;

/** El azul de los colores rápidos (#007aff). */
const isSwatchBlue = ({ r, g, b }: Rgba) =>
  b > 200 && r < 60 && g > 90 && g < 160;

/** El rojo de los colores rápidos (#ff3b60) y su pastel (#ffe6e8). */
const isSwatchRed = ({ r, g, b }: Rgba) =>
  r > 235 && g > 40 && g < 80 && b > 75 && b < 120;
const isPastelRed = ({ r, g, b }: Rgba) =>
  r > 245 && g > 220 && g < 240 && b > 220;

/**
 * Espera a que el editor llegue a su sitio: al volver a editar un texto, sale
 * de donde está el texto en el lienzo con una transición. Se anima entero (el
 * padre del textarea, con el dibujo del texto), no el textarea.
 */
const waitForEditorAtRest = (editor: Locator) =>
  expect
    .poll(() =>
      editor.evaluate(
        (element) => element.parentElement?.getAnimations().length
      )
    )
    .toBe(0);

const centerOf = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

/** El mismo rectángulo, movido lo que va de un punto a otro. */
const shifted = (area: Rect, from: Point, to: Point): Rect => ({
  ...area,
  x: area.x + to.x - from.x,
  y: area.y + to.y - from.y,
});

/**
 * El rectángulo más pequeño que contiene todos los píxeles de `area` que
 * cumplen `predicate`.
 */
const boundsOf = async (
  page: Page,
  area: Rect,
  predicate: (color: Rgba) => boolean
) => {
  const pixels = await screenPixels(page, area);
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (let y = 0; y < pixels.height; y++) {
    for (let x = 0; x < pixels.width; x++) {
      if (!predicate(pixels.at(x, y))) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return {
    left: area.x + left,
    right: area.x + right,
    top: area.y + top,
    bottom: area.y + bottom,
  };
};

/**
 * Dónde está la caja de fondo del texto dentro de `area`. Se mide la caja y no
 * las letras: son blancas, y sobre el lienzo blanco solo se ven dentro de ella.
 * La caja crece con el texto y siempre está centrada en él.
 */
const boxBounds = (page: Page, area: Rect) => boundsOf(page, area, isBox);

/**
 * Espera a la barra del pie del modo nuevo. Es lo último que cambia al pasar
 * de un modo a otro (llega aparte, en una transición): con ella, la app ya
 * terminó el cambio. En la CI, un toque que llegaba 24 ms después del que
 * cambió de modo se perdía, y el texto no se seleccionaba.
 */
const waitForFooterToolbar = (
  page: Page,
  name: "Herramientas de dibujo" | "Herramientas de texto"
) => expect(page.getByRole("toolbar", { name })).toBeVisible();

/** Más estrecho que esto no es una caja: es el marco de selección. */
const MIN_BOX_SPAN = 8;

/**
 * Los tramos de la fila `y`, de `left` a `right`, que son la caja de un
 * texto (negra sobre el lienzo blanco).
 */
const boxSpans = async (page: Page, y: number, left: number, right: number) => {
  const pixels = await screenPixels(page, {
    x: left,
    y,
    width: right - left,
    height: 1,
  });
  const spans: { start: number; end: number }[] = [];
  let spanStart: number | null = null;
  for (let x = 0; x <= pixels.width; x++) {
    const isInBox = x < pixels.width && isBox(pixels.at(x, 0));
    if (isInBox && spanStart === null) spanStart = x;
    if (!isInBox && spanStart !== null) {
      spans.push({ start: left + spanStart, end: left + x });
      spanStart = null;
    }
  }
  return spans.filter((span) => span.end - span.start >= MIN_BOX_SPAN);
};

/** «Texto» del selector de modo: pulsarlo agrega un texto y abre su editor. */
const textButton = (page: Page) => page.getByRole("radio", { name: "Texto" });

/**
 * Agrega un texto con «Texto» y devuelve su editor, listo para escribir y
 * para cerrarse. Espera también a la barra de Texto: mientras React prepara
 * su transición descarta los eventos, y un toque fuera del editor en ese
 * momento se perdía y lo dejaba abierto.
 *
 * Sobre el lienzo blanco sale con letras negras y sin caja. Con `hasBox`, pulsa
 * «Diseño» una vez: caja negra y letras blancas.
 */
const openNewText = async (page: Page, { hasBox = true } = {}) => {
  await textButton(page).click();
  const editor = page.getByRole("textbox", { name: "Texto" });
  await expect(editor).toBeFocused();
  await waitForFooterToolbar(page, "Herramientas de texto");
  if (hasBox) await page.getByRole("button", { name: /^Diseño:/ }).click();
  return editor;
};

/** Abre la fila de fuentes, la de filtros o la de animaciones, encima de la barra. */
const openTextRow = async (
  page: Page,
  name: "Fuente" | "Filtros" | "Animación"
) => {
  await page.getByRole("button", { name: new RegExp(`^${name}:`) }).click();
  const row = page.getByRole("radiogroup", { name, exact: true });
  await expect(row).toBeVisible();
  return row;
};

/** Abre y cierra la fila de colores. */
const mainColorButton = (page: Page) =>
  page.getByRole("button", { name: "Color principal", exact: true });

/** Abre la fila de colores de «Color principal», encima de la barra. */
const openColorRow = async (page: Page) => {
  await mainColorButton(page).click();
  const row = page.getByRole("radiogroup", { name: "Color principal" });
  await expect(row).toBeVisible();
  return row;
};

/** Desliza la fila con el dedo o con la rueda del ratón. */
const scrollTextRow = async (page: Page, row: Locator, touch: boolean) => {
  const center = centerOf((await row.boundingBox()) as Rect);
  if (touch) {
    // Lo bastante para pasar de la opción de al lado sin contar con la inercia
    // del gesto: en una máquina lenta, como la de la CI, no la hay.
    const start = { x: center.x + 100, y: center.y };
    await drag(page, [start, { x: start.x - 240, y: start.y }], true);
    return;
  }
  await page.mouse.move(center.x, center.y);
  for (let notch = 0; notch < 3; notch++) await page.mouse.wheel(0, 100);
};

/** La opción que está más cerca del centro de la fila. */
const centeredOption = (row: Locator) =>
  row.evaluate((list) => {
    const { left, width } = list.getBoundingClientRect();
    const distance = (item: Element) => {
      const box = item.getBoundingClientRect();
      return Math.abs(box.left + box.width / 2 - (left + width / 2));
    };
    const [nearest] = [...list.children].sort(
      (a, b) => distance(a) - distance(b)
    );
    return distance(nearest) < 2 ? nearest.textContent : null;
  });

const expectChosenCentered = (row: Locator) =>
  expect(async () => {
    const chosen = await row.getByRole("radio", { checked: true }).innerText();
    expect(await centeredOption(row)).toBe(chosen);
  }).toPass();

/** El fondo, debajo del texto que se agrega en el centro. */
const belowText = (doc: Rect) => pointIn(doc, 0.5, 0.9);

/** Un sitio vacío junto al borde: ni un texto largo ni la barra llegan ahí. */
const besideText = (doc: Rect) => pointIn(doc, 0.02, 0.85);

/**
 * Quita la selección con un toque en el fondo, que pasa a Dibujar. Espera
 * también a la barra: mientras el navegador la cambia, otro toque se pierde, y
 * una captura de pantalla puede dejar la página parada 4 s.
 */
const deselect = async (page: Page, background: Point, touch: boolean) => {
  await tapAt(page, background, touch);
  await expect(
    page.getByRole("toolbar", { name: "Acciones del elemento" })
  ).toBeHidden();
  await waitForFooterToolbar(page, "Herramientas de dibujo");
};

/**
 * Añade un texto con lo escrito y lo deja sin seleccionar, en Dibujar.
 * Devuelve dónde quedó: el sitio donde estaba el editor mientras se escribía
 * (un texto nuevo se queda donde se escribe, no donde se crea).
 */
const addText = async (
  page: Page,
  doc: Rect,
  touch: boolean,
  { hasBox = true } = {}
) => {
  const editor = await openNewText(page, { hasBox });
  await page.keyboard.type("Hola");
  const where = (await editor.boundingBox()) as Rect;
  // Tocar fuera confirma el texto, que sigue seleccionado en modo Texto.
  await tapAt(page, belowText(doc), touch);
  await expect(editor).toBeHidden();
  await deselect(page, belowText(doc), touch);
  return where;
};

/**
 * Selecciona el texto con un toque. Después de `addText` se está en Dibujar:
 * el toque lo selecciona y pasa a Texto, donde ya se puede mover o editar.
 */
const selectText = async (page: Page, point: Point, touch: boolean) => {
  await tapAt(page, point, touch);
  await expect(
    page.getByRole("toolbar", { name: "Acciones del elemento" })
  ).toBeVisible();
  await waitForFooterToolbar(page, "Herramientas de texto");
};

/**
 * Una franja por el centro del texto (`where`), de lado a lado del documento.
 * El texto crece hacia los dos lados desde su centro, y la franja no llega a
 * la barra de debajo del texto seleccionado (sus botones, con los bordes
 * suavizados, contarían como caja).
 */
const centerBand = (doc: Rect, where: Rect): Rect => ({
  x: doc.x,
  width: doc.width,
  y: where.y + where.height / 4,
  height: where.height / 2,
});

/** Ancho de la caja del texto dentro de `area`. */
const textBoxWidth = async (page: Page, area: Rect) => {
  const bounds = await boxBounds(page, area);
  return bounds.right - bounds.left;
};

/**
 * No hubo zoom: el borde de arriba del documento sigue en su sitio (blanco
 * justo debajo, el fondo de la app justo encima).
 */
const expectNoZoom = async (page: Page, doc: Rect) => {
  const edgeX = doc.x + 10;
  expect(isWhite(await screenColor(page, { x: edgeX, y: doc.y + 3 }))).toBe(
    true
  );
  expect(isWhite(await screenColor(page, { x: edgeX, y: doc.y - 3 }))).toBe(
    false
  );
};

/**
 * Arrastra con un dedo el texto que está en `where` y comprueba que solo se
 * mueve. Si otro dedo, ya levantado, siguiera contando como apoyado, este
 * sería el segundo de un pellizco, y el texto crecería y giraría.
 */
const expectFingerOnlyMovesText = async (
  page: Page,
  doc: Rect,
  where: Rect
) => {
  // Una franja de lado a lado del documento con todo el texto y aire por
  // arriba, sin llegar a la barra de acciones (debajo del texto): el texto se
  // arrastra hacia la derecha, sin salir de ella.
  const center = centerOf(where);
  const band = {
    x: doc.x,
    width: doc.width,
    y: where.y - where.height,
    height: where.height * 2,
  };
  const boxSize = async () => {
    const bounds = await boxBounds(page, band);
    return {
      left: bounds.left,
      width: bounds.right - bounds.left,
      height: bounds.bottom - bounds.top,
    };
  };
  await expect.poll(() => textBoxWidth(page, band)).toBeGreaterThan(0);
  const before = await boxSize();

  await drag(page, [center, { x: center.x + 100, y: center.y }], true);
  await expect
    .poll(async () => (await boxSize()).left)
    .toBeGreaterThan(before.left + 70);
  const after = await boxSize();
  expect(Math.abs(after.width - before.width)).toBeLessThan(3);
  expect(Math.abs(after.height - before.height)).toBeLessThan(3);
};

test.describe("Texto", () => {
  test.beforeEach(async ({ page }) => {
    await openBlankCanvas(page);
  });

  test("añade un texto y lo vuelve a editar", async ({ page, isMobile }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    const center = centerOf(where);
    await expect
      .poll(() => countPixels(page, where, isBox))
      .toBeGreaterThan(50);

    // Desde Dibujar, un toque lo selecciona y otro, ya seleccionado, abre su
    // editor: un doble clic a ritmo de persona. (`dblclick` de Playwright va
    // tan rápido que Konva aún no sabe que el texto se puede tocar.)
    await selectText(page, center, isMobile);
    await tapAt(page, center, isMobile);
    const editor = page.getByRole("textbox", { name: "Texto" });
    await expect(editor).toHaveValue("Hola");
    // El cursor queda al final y no se selecciona el texto.
    expect(
      await editor.evaluate((element: HTMLTextAreaElement) => [
        element.selectionStart,
        element.selectionEnd,
      ])
    ).toEqual([4, 4]);
  });

  test("«Agregar texto», al lado de la barra: mientras se escribe solo termina el texto; después, abre otro", async ({
    page,
    isMobile,
  }) => {
    const editor = await openNewText(page);
    await page.keyboard.type("Hola");
    const addTextButton = page.getByRole("button", { name: "Agregar texto" });
    const press = () =>
      isMobile ? addTextButton.tap() : addTextButton.click();

    // Como «Texto» de la cabecera: el texto escrito se queda, seleccionado.
    await press();
    await expect(editor).toBeHidden();
    await waitForFooterToolbar(page, "Herramientas de texto");

    await press();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue("");
  });

  test("la fila de fuentes: deslizarla elige la que queda en el centro, y es un solo paso de «Deshacer»", async ({
    page,
    isMobile,
  }) => {
    await openNewText(page);
    await page.keyboard.type("Hola");
    await page.getByRole("button", { name: "Agregar texto" }).click();
    await waitForFooterToolbar(page, "Herramientas de texto");

    const row = await openTextRow(page, "Fuente");
    await expect.poll(() => centeredOption(row)).toBe("Sistema");
    await scrollTextRow(page, row, isMobile);
    // Pasa por varias fuentes: la de al lado es Caveat.
    await expect(row.getByRole("radio", { checked: true })).not.toHaveText(
      /Sistema|Caveat/
    );
    await expectChosenCentered(row);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(row.getByRole("radio", { name: "Sistema" })).toBeChecked();
    await expectChosenCentered(row);

    await page.getByRole("button", { name: /^Fuente:/ }).click();
    await expect(row).toBeHidden();
  });

  test("la fila de filtros: deslizarla pone el del centro, en un solo paso de «Deshacer», y no sale a la vez que la de fuentes", async ({
    page,
    isMobile,
  }) => {
    await openNewText(page);
    await page.keyboard.type("Hola");
    await page.getByRole("button", { name: "Agregar texto" }).click();
    await waitForFooterToolbar(page, "Herramientas de texto");

    const fonts = await openTextRow(page, "Fuente");
    const row = await openTextRow(page, "Filtros");
    await expect(fonts).toBeHidden();
    const noFilter = row.getByRole("radio", { name: "Sin filtro" });
    await expect(noFilter).toBeChecked();

    await scrollTextRow(page, row, isMobile);
    // Pasa por varios filtros: el de al lado es Purpurina.
    const chosen = row.getByRole("radio", { checked: true });
    await expect(chosen).toHaveText(/./);
    await expect(chosen).not.toHaveText("Purpurina");
    await expectChosenCentered(row);
    await expect(
      page.getByRole("button", {
        name: `Filtros: ${await chosen.innerText()}`,
      })
    ).toBeVisible();

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(noFilter).toBeChecked();
    await expectChosenCentered(row);
  });

  test("en escritorio, un nombre largo se ve entero en «Fuente», que no cambia de tamaño", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "En el móvil, el botón muestra «Aa»");
    await openNewText(page);
    await page.keyboard.type("Hola");
    const button = page.getByRole("button", { name: /^Fuente:/ });
    const size = async () => {
      const { width, height } = (await button.boundingBox()) as Rect;
      return { width, height };
    };
    const systemSize = await size();

    const row = await openTextRow(page, "Fuente");
    await row.getByRole("radio", { name: "Press Start 2P" }).click();
    await expect(button).toHaveAccessibleName("Fuente: Press Start 2P");
    // Lo que sobresale del botón (al descargarse la fuente, se ajusta).
    await expect
      .poll(() =>
        button.evaluate((node) => {
          const name = document.createRange();
          name.selectNodeContents(node);
          const text = name.getBoundingClientRect();
          const box = node.getBoundingClientRect();
          return Math.max(box.left - text.left, text.bottom - box.bottom);
        })
      )
      .toBeLessThanOrEqual(0);
    await expect(button).toHaveText("Press Start 2P");
    expect(await size()).toEqual(systemSize);
  });

  test("la fila de fuentes cambia el texto mientras se escribe, sin cerrar el editor", async ({
    page,
    isMobile,
  }) => {
    const editor = await openNewText(page);
    await page.keyboard.type("Hola");
    const row = await openTextRow(page, "Fuente");
    await scrollTextRow(page, row, isMobile);
    await expect(row.getByRole("radio", { name: "Sistema" })).not.toBeChecked();
    await expect(editor).toBeFocused();

    await row.getByRole("radio", { name: "Sistema" }).click();
    await expect(row.getByRole("radio", { name: "Sistema" })).toBeChecked();
    await expectChosenCentered(row);
    await expect(editor).toBeFocused();
  });

  test("deshacer un texto nuevo quita su estilo y luego el texto, sin dejar una caja vacía", async ({
    page,
  }) => {
    const editor = await openNewText(page);
    await page.keyboard.type("Hola");
    await waitForEditorAtRest(editor);
    // La franja del editor, con sitio a los lados para la negrita.
    const box = (await editor.boundingBox()) as Rect;
    const band = { ...box, x: box.x - 40, width: box.width + 80 };
    const weight = page.getByRole("button", { name: /^Grosor/ });
    await weight.click();
    await page.getByRole("button", { name: "Agregar texto" }).click();
    await expect(editor).toBeHidden();
    await expect.poll(() => textBoxWidth(page, band)).toBeGreaterThan(0);

    const undo = page.getByRole("button", { name: "Deshacer" });
    await undo.click();
    await expect(weight).toHaveAccessibleName("Grosor: Normal");
    // Vacía, la caja mide solo sus dos márgenes: menos de lo que tiene de alto.
    expect(await textBoxWidth(page, band)).toBeGreaterThan(band.height);

    await undo.click();
    // El paso de la caja («Diseño») y el del texto: ya no hay nada que medir.
    await undo.click();
    await expect.poll(() => textBoxWidth(page, band)).toBeLessThan(0);
    await expect(undo).toBeDisabled();
  });

  test("al escribir más en un texto, crece hacia los dos lados y su centro no se mueve", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    const center = centerOf(where);
    // La franja del texto, a todo lo ancho del documento.
    const band = {
      x: doc.x,
      width: doc.width,
      y: where.y,
      height: where.height,
    };
    const boxCenter = async () => {
      const { left, right } = await boxBounds(page, band);
      return (left + right) / 2;
    };
    await expect.poll(() => textBoxWidth(page, band)).toBeGreaterThan(0);
    const centerBefore = await boxCenter();
    const widthBefore = await textBoxWidth(page, band);

    await selectText(page, center, isMobile);
    await tapAt(page, center, isMobile);
    const editor = page.getByRole("textbox", { name: "Texto" });
    await expect(editor).toBeFocused();
    await page.keyboard.type(" a todos");
    await tapAt(page, pointIn(doc, 0.5, 0.9), isMobile);
    await expect(editor).toBeHidden();

    await expect
      .poll(() => textBoxWidth(page, band))
      .toBeGreaterThan(widthBefore * 2);
    // Con un margen: el navegador y Konva no dibujan la letra idéntica.
    expect(Math.abs((await boxCenter()) - centerBefore)).toBeLessThan(4);
  });

  test("el botón «Grosor» alterna entre normal y negrita, y la barra cabe en una fila", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    // La franja del texto, a todo lo ancho del documento (la negrita ensancha).
    const band = {
      x: doc.x,
      width: doc.width,
      y: where.y,
      height: where.height,
    };
    await expect.poll(() => textBoxWidth(page, band)).toBeGreaterThan(0);
    const normalWidth = await textBoxWidth(page, band);

    await tapAt(page, centerOf(where), isMobile); // lo selecciona
    const weight = page.getByRole("button", { name: /^Grosor:/ });
    await expect(weight).toHaveAccessibleName("Grosor: Normal");
    await weight.click();
    await expect(weight).toHaveAccessibleName("Grosor: Negrita");
    // La caja suma el margen al ancho de las letras: ensancha menos (un 7 %).
    await expect
      .poll(() => textBoxWidth(page, band))
      .toBeGreaterThan(normalWidth * 1.03);

    await weight.click();
    await expect(weight).toHaveAccessibleName("Grosor: Normal");
    await expect
      .poll(async () =>
        Math.abs((await textBoxWidth(page, band)) - normalWidth)
      )
      .toBeLessThan(3);

    // Con todos los botones, la barra sigue en una sola fila.
    const toolbar = page.getByRole("toolbar", {
      name: "Herramientas de texto",
    });
    expect(((await toolbar.boundingBox()) as Rect).height).toBeLessThan(80);
  });

  test("mientras se escribe, la barra y el slider de tamaño cambian el estilo sin terminar la edición", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    await page.keyboard.type("Hola");

    // Un botón de la barra cambia el estilo y el foco sigue en el editor.
    const weight = page.getByRole("button", { name: /^Grosor:/ });
    await weight.click();
    await expect(weight).toHaveAccessibleName("Grosor: Negrita");
    await expect(editor).toBeFocused();
    await page.keyboard.type(" mundo");

    // El slider se lleva el foco, pero la edición sigue, y la letra del
    // editor crece en pantalla lo mismo que el tamaño elegido.
    const slider = page.getByRole("slider", { name: "Tamaño del texto" });
    const fontSize = async () =>
      parseFloat((await slider.getAttribute("aria-valuetext")) as string);
    /** La letra del editor en pantalla: la suya, por la escala del editor. */
    const editorFontOnScreen = () =>
      editor.evaluate(
        (element: HTMLTextAreaElement) =>
          parseFloat(getComputedStyle(element).fontSize) *
          (element.getBoundingClientRect().width / element.offsetWidth)
      );
    const sizeBefore = await fontSize();
    const fontBefore = await editorFontOnScreen();
    await slider.press("PageUp");
    await expect.poll(fontSize).toBeGreaterThan(sizeBefore * 1.1);
    const growth = (await fontSize()) / sizeBefore;
    await expect
      .poll(async () => (await editorFontOnScreen()) / fontBefore)
      .toBeCloseTo(growth, 1);

    // Ahí Retroceso no borra el texto que se está escribiendo.
    await slider.press("Backspace");
    await expect(editor).toBeVisible();
    await expect(editor).toHaveValue("Hola mundo");

    // Se vuelve al editor para seguir escribiendo; tocar fuera termina.
    await editor.click();
    await page.keyboard.press("End");
    await page.keyboard.type("!");
    await expect(editor).toHaveValue("Hola mundo!");
    await tapAt(page, besideText(doc), isMobile);
    await expect(editor).toBeHidden();
  });

  test("un texto de varias líneas sale centrado; el botón de alineación lo pasa a la izquierda y a la derecha", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    await page.keyboard.type("Hola mundo");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Hi");
    const box = (await editor.boundingBox()) as Rect;
    await tapAt(page, pointIn(doc, 0.5, 0.9), isMobile);
    await expect(editor).toBeHidden();

    // Cada línea, por separado: la de arriba es la larga y la de abajo la corta.
    // La caja sigue a cada línea, así que se mide en una franja fina a la
    // altura del centro de cada una (lejos de donde se unen las dos y de las
    // asas del marco de selección).
    const lineBox = (heightRatio: number) =>
      boxBounds(page, {
        x: box.x - 12,
        width: box.width + 24,
        y: box.y + box.height * heightRatio - 2,
        height: 4,
      });
    const lines = async () => ({
      top: await lineBox(0.25),
      bottom: await lineBox(0.75),
    });
    const middle = ({ left, right }: { left: number; right: number }) =>
      (left + right) / 2;
    await expect
      .poll(async () => (await lines()).top.right)
      .toBeGreaterThan(box.x);

    // Un texto nuevo viene centrado: la línea corta queda bajo el medio de la larga.
    let { top, bottom } = await lines();
    expect(Math.abs(middle(bottom) - middle(top))).toBeLessThan(4);
    expect(bottom.left - top.left).toBeGreaterThan(20);

    await tapAt(page, centerOf(box), isMobile); // lo selecciona
    const alignment = page.getByRole("button", { name: /^Alineación:/ });
    await expect(alignment).toHaveAccessibleName("Alineación: centrado");

    await alignment.click();
    await expect(alignment).toHaveAccessibleName("Alineación: a la izquierda");
    await expect
      .poll(async () => {
        ({ top, bottom } = await lines());
        return Math.abs(bottom.left - top.left);
      })
      .toBeLessThan(4);

    await alignment.click();
    await expect(alignment).toHaveAccessibleName("Alineación: a la derecha");
    await expect
      .poll(async () => {
        ({ top, bottom } = await lines());
        return Math.abs(bottom.right - top.right);
      })
      .toBeLessThan(4);
    expect(top.left - bottom.left).toBeLessThan(-20);
  });

  test("«Restablecer» de «Fuente y estilo», mientras se escribe: quita lo cambiado en el panel, no lo de la barra, y se sigue escribiendo", async ({
    page,
  }) => {
    const editor = await openNewText(page);
    await page.keyboard.type("Hola mundo");
    // Desde la barra: una fuente y el contorno.
    const fontButton = page.getByRole("button", { name: /^Fuente:/ });
    await fontButton.click();
    await page
      .getByRole("radiogroup", { name: "Fuente" })
      .getByRole("radio", { name: "Caveat" })
      .click();
    await expect(fontButton).toHaveAccessibleName("Fuente: Caveat");
    await fontButton.click();
    await page.getByRole("button", { name: "Contorno" }).click();
    const start = (await editor.boundingBox()) as Rect;

    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const resetButton = panel.getByRole("button", { name: "Restablecer" });
    await expect(resetButton).toBeDisabled();
    await panel.getByRole("radio", { name: "Pacifico" }).click();
    await panel.getByRole("slider", { name: "Interlineado" }).press("End");
    await panel.getByRole("slider", { name: "Margen" }).press("End");

    await resetButton.click();
    await page
      .getByRole("alertdialog", { name: "¿Restablecer los ajustes del panel?" })
      .getByRole("button", { name: "Restablecer" })
      .click();
    await expect(resetButton).toBeDisabled();
    await expect(panel.getByRole("radio", { name: "Caveat" })).toBeChecked();
    await expect(
      panel.getByRole("checkbox", { name: "Contorno" })
    ).toBeChecked();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    const end = (await editor.boundingBox()) as Rect;
    for (const side of ["x", "y", "width", "height"] as const) {
      expect(Math.abs(end[side] - start[side])).toBeLessThan(2);
    }
    await editor.press("End");
    await page.keyboard.type("!");
    await expect(editor).toHaveValue("Hola mundo!");
  });

  test("al cambiar la fuente, el grosor, el tamaño y la caja de fondo, el centro del texto no se mueve", async ({
    page,
    isMobile,
  }) => {
    // Lee muchos píxeles de pantalla: con toda la suite en paralelo, en
    // escritorio no le bastan 30 s.
    test.slow();
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    // Un texto algo largo: los cambios de ancho se notan más.
    await page.keyboard.type("Hola mundo");
    const where = (await editor.boundingBox()) as Rect;
    // El primer toque termina el texto; el segundo le quita la selección, para
    // medirlo sin el marco ni su barra.
    await tapAt(page, besideText(doc), isMobile);
    await expect(editor).toBeHidden();
    await deselect(page, besideText(doc), isMobile);

    // Una franja de tres alturas del texto, a todo el ancho del documento: le
    // caben el texto más grande y el de otra fuente.
    const band = {
      x: doc.x,
      width: doc.width,
      y: where.y - where.height,
      height: where.height * 3,
    };
    const letters = async () => {
      const { left, right, top, bottom } = await boundsOf(
        page,
        band,
        isSwatchRed
      );
      return {
        width: right - left,
        center: { x: (left + right) / 2, y: (top + bottom) / 2 },
      };
    };
    /** Espera a que el ancho de las letras cambie (más de `minimum` px). */
    const waitForWidthChange = (previous: number, minimum = 3) =>
      expect
        .poll(async () => Math.abs((await letters()).width - previous))
        .toBeGreaterThan(minimum);
    const expectCenterKept = async (
      start: Point,
      width: number,
      margin = 0.03
    ) => {
      const { center } = await letters();
      const tolerance = 3 + margin * width;
      expect(Math.abs(center.x - start.x)).toBeLessThan(tolerance);
      expect(Math.abs(center.y - start.y)).toBeLessThan(tolerance);
    };

    await tapAt(page, centerOf(where), isMobile); // lo selecciona

    // Las letras se pintan de rojo («Color propio»): así se distinguen de la
    // caja de fondo, del lienzo y del marco de selección (azul), y siguen rojas
    // al quitarla (al final).
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await panel.getByRole("checkbox", { name: "Color propio" }).check();
    await panel.getByRole("button", { name: "Color del texto" }).click();
    const picker = page.getByRole("dialog", { name: "Color del texto" });
    await picker.getByRole("button", { name: "Color #ff3b60" }).click();
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect.poll(async () => (await letters()).width).toBeGreaterThan(0);
    const start = await letters();

    // Fuente: Cinzel es un 20 % más ancha que la del sistema. Se mide con el
    // panel ya cerrado: tapa parte de la franja.
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    await panel.getByRole("radio", { name: "Cinzel" }).click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await waitForWidthChange(start.width);
    const withFont = await letters();
    expect(withFont.width).toBeGreaterThan(start.width * 1.1);
    await expectCenterKept(start.center, start.width);

    // Grosor: un cambio pequeño, así que el margen también lo es.
    await page.getByRole("button", { name: /^Grosor:/ }).click();
    await waitForWidthChange(withFont.width, 1);
    const withWeight = await letters();
    await expectCenterKept(start.center, start.width, 0.015);

    // Ctrl/⌘ + B es lo mismo que el botón (y en el build de producción, donde
    // el editor le da la medición): vuelve a «Normal» sin mover el centro.
    await page.keyboard.press("ControlOrMeta+B");
    await expect(
      page.getByRole("button", { name: /^Grosor:/ })
    ).toHaveAccessibleName("Grosor: Normal");
    await waitForWidthChange(withWeight.width, 1);
    const withShortcut = await letters();
    await expectCenterKept(start.center, start.width, 0.015);

    // Tamaño: un RePág lo sube de 86 a 99 px (el slider va de 22 a 270). Con
    // más, el texto podría pasar del 90 % del lienzo y repartirse en líneas.
    const slider = page.getByRole("slider", { name: "Tamaño del texto" });
    await slider.press("PageUp");
    await expect
      .poll(async () => (await letters()).width)
      .toBeGreaterThan(withShortcut.width * 1.1);
    await expectCenterKept(start.center, start.width);

    // Interletrado: las letras se separan hacia los dos lados. Un 5 %: con
    // más, tampoco cabría en una línea.
    const withSize = await letters();
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const letterSpacing = panel.getByRole("slider", { name: "Interletrado" });
    for (let step = 0; step < 5; step++)
      await letterSpacing.press("ArrowRight");
    await expect(letterSpacing).toHaveAttribute("aria-valuetext", "5 %");
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect
      .poll(async () => (await letters()).width)
      .toBeGreaterThan(withSize.width * 1.04);
    await expectCenterKept(start.center, start.width);

    // Caja de fondo: ensanchar su margen o quitarla cambia la caja, no las
    // letras, que se quedan donde están. Cada paso por separado (si no, uno
    // compensaría al otro) y con el panel cerrado.
    const beforeBox = await letters();
    const expectLettersStill = async () => {
      const { center } = await letters();
      expect(Math.abs(center.x - beforeBox.center.x)).toBeLessThan(3);
      expect(Math.abs(center.y - beforeBox.center.y)).toBeLessThan(3);
    };
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    await panel.getByRole("slider", { name: "Margen" }).press("End");
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expectLettersStill();

    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    await panel.getByRole("checkbox", { name: "Caja de fondo" }).uncheck();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expectLettersStill();
  });

  test("un texto nuevo queda donde se escribió", async ({ page, isMobile }) => {
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    await page.keyboard.type("Hola");
    const box = (await editor.boundingBox()) as Rect;
    const area: Rect = {
      x: box.x - 12,
      y: box.y - 12,
      width: box.width + 24,
      height: box.height + 24,
    };
    // Dónde se ve la caja mientras se escribe.
    const typed = await boxBounds(page, area);

    await tapAt(page, pointIn(doc, 0.5, 0.9), isMobile);
    await expect(editor).toBeHidden();
    await expect.poll(() => countPixels(page, area, isBox)).toBeGreaterThan(50);

    // Ya como texto del lienzo, la caja está en el mismo sitio (con un
    // margen: el navegador y Konva no dibujan la letra idéntica).
    const placed = await boxBounds(page, area);
    for (const side of ["left", "right", "top", "bottom"] as const) {
      expect(Math.abs(placed[side] - typed[side])).toBeLessThanOrEqual(4);
    }
  });

  const longTexts = [
    [
      "con espacios",
      "Un texto largo que debe repartirse en varias líneas al llegar al noventa por ciento del ancho del lienzo",
    ],
    [
      "sin espacios (una sola palabra)",
      "Supercalifragilisticoespialidosoabcdefghijklmnopqrstuvwxyz0123456789",
    ],
  ] as const;
  for (const [name, text] of longTexts) {
    test(`un texto largo ${name} no pasa del 90 % del lienzo: se reparte en líneas, escribiéndolo y ya confirmado`, async ({
      page,
      isMobile,
    }) => {
      const doc = await documentRect(page);
      const maxWidth = doc.width * 0.9;
      const editor = await openNewText(page);
      await page.keyboard.type(text);

      // Escribiéndolo, el editor llega al máximo (no lo pasa) y ocupa varias
      // líneas. Un margen de 3 píxeles: `documentRect` mide el documento un par
      // de píxeles más estrecho de lo que es (sus bordes salen suavizados).
      const box = (await editor.boundingBox()) as Rect;
      // Sin desbordarse por el lado: una palabra sin espacios se parte por
      // letras mientras se escribe, como en el lienzo.
      expect(
        await editor.evaluate(
          (element) => element.scrollWidth - element.clientWidth
        )
      ).toBeLessThanOrEqual(1);
      expect(box.width).toBeLessThanOrEqual(maxWidth + 3);
      expect(box.width).toBeGreaterThan(maxWidth - 2);
      expect(box.height).toBeGreaterThan(0.2 * Math.min(doc.width, doc.height));

      // Ya confirmado, el texto del lienzo ocupa el mismo sitio: nada fuera del
      // 90 % (a los lados), caja hasta cerca de su borde derecho y en varias
      // líneas. Se miran franjas finas: contar píxeles en todo el documento
      // tarda unos 10 s en escritorio.
      await tapAt(page, besideText(doc), isMobile);
      await expect(editor).toBeHidden();
      const rows = { y: box.y, height: box.height };
      const innerRight: Rect = {
        x: box.x + box.width * 0.75,
        width: box.width * 0.25,
        ...rows,
      };
      await expect
        .poll(() => countPixels(page, innerRight, isBox))
        .toBeGreaterThan(20);
      const outsideLeft: Rect = {
        x: doc.x,
        width: box.x - 3 - doc.x,
        ...rows,
      };
      const outsideRight: Rect = {
        x: box.x + box.width + 3,
        width: doc.x + doc.width - (box.x + box.width + 3),
        ...rows,
      };
      expect(await countPixels(page, outsideLeft, isBox)).toBe(0);
      expect(await countPixels(page, outsideRight, isBox)).toBe(0);
      // Varias líneas: la caja cubre a lo alto casi todo el editor (el texto
      // sale centrado, así que sus líneas no empiezan todas en el borde
      // izquierdo).
      const painted = await boxBounds(page, {
        x: box.x,
        width: box.width,
        ...rows,
      });
      expect(painted.bottom - painted.top).toBeGreaterThan(
        0.2 * Math.min(doc.width, doc.height)
      );
    });
  }

  test("al editar un texto lejos, el editor sale centrado y arriba, y el texto vuelve a su sitio", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    const start = centerOf(where);
    // Después de `addText` se está en Dibujar: se selecciona para moverlo.
    await selectText(page, start, isMobile);
    const far = pointIn(doc, 0.75, 0.8);
    await drag(page, [start, far], isMobile);
    const moved = shifted(where, start, far);
    await expect
      .poll(() => countPixels(page, moved, isBox))
      .toBeGreaterThan(50);

    // Se edita desde donde está. Tras arrastrarlo ya está seleccionado: en el
    // móvil basta un toque (un segundo caería fuera del editor y lo cerraría).
    if (isMobile) {
      await tapAt(page, far, true);
    } else {
      await page.mouse.dblclick(far.x, far.y);
    }
    const editor = page.getByRole("textbox", { name: "Texto" });
    await expect(editor).toBeFocused();
    await waitForEditorAtRest(editor);

    // Sale centrado en horizontal y por encima de donde estaba el texto.
    const stage = await stageRect(page);
    const box = (await editor.boundingBox()) as Rect;
    expect(
      Math.abs(box.x + box.width / 2 - (stage.x + stage.width / 2))
    ).toBeLessThan(3);
    expect(box.y + box.height).toBeLessThan(far.y);

    // Al terminar, el texto sigue donde estaba (y no donde se escribió).
    await tapAt(page, pointIn(doc, 0.15, 0.15), isMobile);
    await expect(editor).toBeHidden();
    await expect
      .poll(() => countPixels(page, moved, isBox))
      .toBeGreaterThan(50);
    expect(await countPixels(page, where, isBox)).toBe(0);
  });

  test("aplica un degradado al texto", async ({ page, isMobile }) => {
    const doc = await documentRect(page);
    const area = await addText(page, doc, isMobile);
    // Blanco sobre la caja gris: sin color todavía.
    await expect.poll(() => countPixels(page, area, isBox)).toBeGreaterThan(50);
    expect(await countPixels(page, area, isColorful)).toBeLessThan(10);

    await tapAt(page, centerOf(area), isMobile);
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await panel.getByRole("checkbox", { name: "Degradado" }).check();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    // Hasta que no termina de cerrarse, la hoja sigue encima del lienzo y un
    // toque cae sobre ella (aquí desmarcaría el degradado).
    await expect(panel).toBeHidden();
    // Sin selección: el marco azul no cuenta como color del texto.
    await deselect(page, belowText(doc), isMobile);

    await expect
      .poll(() => countPixels(page, area, isColorful))
      .toBeGreaterThan(50);
  });

  test("con degradado, Safari no movería la sombra (no va con él en una misma línea) ni pintaría los emojis (van aparte)", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    // Cuenta lo que Safari pintaría mal, y todo lo pintado con el degradado.
    await page.evaluate(() => {
      const counts = { gradient: 0, withShadow: 0, withEmoji: 0 };
      Object.assign(window, { gradientLines: counts });
      const { fillText } = CanvasRenderingContext2D.prototype;
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        if (this.fillStyle instanceof CanvasGradient) {
          counts.gradient++;
          if (this.shadowColor !== "rgba(0, 0, 0, 0)") counts.withShadow++;
          if (args[0].includes("😀")) counts.withEmoji++;
        }
        fillText.apply(this, args);
      };
    });
    const editor = await openNewText(page);
    await page.keyboard.type("Hola 😀");
    await page.getByRole("button", { name: "Sombra" }).click();
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await panel.getByRole("checkbox", { name: "Degradado" }).check();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await tapAt(page, belowText(doc), isMobile);
    await expect(editor).toBeHidden();

    // En la vista previa, en el editor y en el lienzo.
    const lines = () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              gradientLines: Record<
                "gradient" | "withShadow" | "withEmoji",
                number
              >;
            }
          ).gradientLines
      );
    await expect.poll(async () => (await lines()).gradient).toBeGreaterThan(0);
    expect(await lines()).toMatchObject({ withShadow: 0, withEmoji: 0 });
  });

  test("«Diseño»: el color principal pasa de las letras a la caja y otra vez a las letras, y el otro es su pastel", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const area = await addText(page, doc, isMobile, { hasBox: false });
    // Sobre el lienzo blanco, un texto nuevo es negro y va sin caja.
    expect(await countPixels(page, area, isDark)).toBeGreaterThan(50);
    expect(await countPixels(page, area, isLight)).toBeGreaterThan(
      await countPixels(page, area, isDark)
    );
    await selectText(page, centerOf(area), isMobile);
    const design = page.getByRole("button", { name: /^Diseño:/ });
    await expect(design).toHaveAccessibleName("Diseño: solo texto");
    const colors = await openColorRow(page);
    await colors.getByRole("radio", { name: "Rojo" }).click();

    const redPixels = () => countPixels(page, area, isSwatchRed);
    const pastelPixels = () => countPixels(page, area, isPastelRed);
    await expect.poll(redPixels).toBeGreaterThan(50);
    const letters = await redPixels();
    expect(await pastelPixels()).toBeLessThan(letters / 2);

    // La caja ocupa más que las letras: así se sabe qué lleva cada color.
    await design.click();
    await expect.poll(redPixels).toBeGreaterThan(letters * 1.5);
    expect(await pastelPixels()).toBeGreaterThan(50);

    await design.click();
    await expect.poll(pastelPixels).toBeGreaterThan(letters * 1.5);
    expect(await redPixels()).toBeGreaterThan(50);
  });

  test("la fila de «Color principal»: deslizarla no elige, y pulsar un color lo pone sin cerrar el editor, en un paso de «Deshacer»", async ({
    page,
    isMobile,
  }) => {
    const editor = await openNewText(page, { hasBox: false });
    await page.keyboard.type("Hola");
    const row = await openColorRow(page);
    const black = row.getByRole("radio", { name: "Negro" });
    await expect(black).toBeChecked();

    await scrollTextRow(page, row, isMobile);
    await expect
      .poll(() => row.evaluate((list) => list.scrollLeft))
      .toBeGreaterThan(50);
    await expect(black).toBeChecked();

    const turquoise = row.getByRole("radio", { name: "Turquesa" });
    await turquoise.click();
    await expect(turquoise).toBeChecked();
    await expect(editor).toBeFocused();

    await page.getByRole("button", { name: "Agregar texto" }).click();
    await expect(editor).toBeHidden();
    await expect(turquoise).toBeChecked();
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(black).toBeChecked();
  });

  test("«Color principal»: con una caja clara, las letras pasan solas a un tono oscuro", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const area = await addText(page, doc, isMobile);

    await tapAt(page, centerOf(area), isMobile);
    const row = await openColorRow(page);
    await page.getByRole("button", { name: "Más colores" }).click();
    const picker = page.getByRole("dialog", { name: "Color principal" });
    await picker.getByLabel("Hex").fill("ffe066");
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    // En escritorio, la fila tapa el sitio donde se toca el fondo.
    await mainColorButton(page).click();
    await expect(row).toBeHidden();
    await deselect(page, belowText(doc), isMobile);

    // La caja es amarilla. Lo oscuro son las letras: antes eran blancas.
    await expect
      .poll(() => countPixels(page, area, isColorful))
      .toBeGreaterThan(50);
    expect(await countPixels(page, area, isDark)).toBeGreaterThan(50);
    expect(await countPixels(page, area, isLight)).toBeLessThan(
      await countPixels(page, area, isDark)
    );
  });

  test("con «Color propio» en «Fuente y estilo», el texto se pinta del color elegido", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const area = await addText(page, doc, isMobile);
    await tapAt(page, centerOf(area), isMobile);
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await expect(
      panel.getByRole("button", { name: "Sobre Color propio" })
    ).toBeVisible();
    await panel.getByRole("checkbox", { name: "Color propio" }).check();
    await panel.getByRole("button", { name: "Color del texto" }).click();
    const picker = page.getByRole("dialog", { name: "Color del texto" });
    await picker.getByRole("button", { name: "Color #007aff" }).click();
    await page.keyboard.press("Escape");
    await expect(picker).toBeHidden();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await deselect(page, belowText(doc), isMobile);

    await expect
      .poll(() => countPixels(page, area, isSwatchBlue))
      .toBeGreaterThan(50);
  });

  test("en «Fuente y estilo», el color del contorno se abre en un globo junto a su botón", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    await tapAt(page, centerOf(where), isMobile);
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await panel.getByRole("checkbox", { name: "Contorno" }).check();

    // Exacto: el icono de ayuda de al lado se llama «Sobre Color del contorno».
    const button = panel.getByRole("button", {
      name: "Color del contorno",
      exact: true,
    });
    await button.scrollIntoViewIfNeeded();
    await button.click();
    const popover = page.getByRole("dialog", { name: "Color del contorno" });
    await expect(popover).toBeVisible();
    const buttonBox = await button.boundingBox();
    const popoverBox = await popover.boundingBox();
    if (!buttonBox || !popoverBox)
      throw new Error("No se ve el botón o el globo");
    // Debajo del botón, o encima si no cabe; nunca tapándolo.
    expect(
      popoverBox.y >= buttonBox.y + buttonBox.height ||
        popoverBox.y + popoverBox.height <= buttonBox.y
    ).toBe(true);

    // Tocar el área de color cambia el contorno (también dentro de la hoja
    // del móvil, que es modal).
    const hex = popover.getByLabel("Hex");
    const before = await hex.inputValue();
    const area = await popover
      .locator(".react-colorful__saturation")
      .boundingBox();
    if (!area) throw new Error("No se ve el área de color");
    await page.mouse.click(
      area.x + area.width * 0.8,
      area.y + area.height * 0.8
    );
    await expect(hex).not.toHaveValue(before);

    // Escape cierra el globo, no el panel.
    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect(panel).toBeVisible();
  });

  test("con el globo de color abierto, el panel se oscurece un poco, salvo el botón que lo abrió", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    await tapAt(page, centerOf(where), isMobile);
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await panel.getByRole("checkbox", { name: "Contorno" }).check();
    const button = panel.getByRole("button", {
      name: "Color del contorno",
      exact: true,
    });
    await button.scrollIntoViewIfNeeded();
    const buttonBox = (await button.boundingBox()) as Rect;
    const panelBox = (await panel.boundingBox()) as Rect;
    // Fondo del panel en la fila del botón, a la derecha: el globo sale
    // debajo (o encima) del botón y no lo tapa.
    const panelPoint = {
      x: panelBox.x + panelBox.width - 12,
      y: buttonBox.y + buttonBox.height / 2,
    };
    // El texto del botón y el borde de su muestra (gris claro).
    const isLightGray = ({ r, g, b }: Rgba) => Math.min(r, g, b) > 130;
    const brightness = async () => (await screenColor(page, panelPoint)).r;
    const before = await brightness();
    const buttonPixels = await countPixels(page, buttonBox, isLightGray);
    expect(buttonPixels).toBeGreaterThan(20);

    await button.click();
    const popover = page.getByRole("dialog", { name: "Color del contorno" });
    await expect(popover).toBeVisible();
    await expect.poll(brightness).toBeLessThan(before - 5);
    // El botón queda en un hueco, sin oscurecer.
    expect(await countPixels(page, buttonBox, isLightGray)).toBeGreaterThan(
      buttonPixels * 0.8
    );

    await page.keyboard.press("Escape");
    await expect(popover).toBeHidden();
    await expect.poll(brightness).toBe(before);
  });

  test("tocar fuera del globo de color solo lo cierra: no pulsa lo de detrás ni cierra el panel", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    await tapAt(page, centerOf(where), isMobile);
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await panel.getByRole("checkbox", { name: "Contorno" }).check();
    const button = panel.getByRole("button", {
      name: "Color del contorno",
      exact: true,
    });
    const autoContrast = panel.getByRole("checkbox", {
      name: "Contraste automático",
    });
    const popover = page.getByRole("dialog", { name: "Color del contorno" });
    await expect(autoContrast).toBeChecked();
    // Con la sección ya abierta, la casilla se deja abajo del panel: así el
    // globo sale hacia arriba. Hacia abajo la taparía, y no se podría tocar.
    await panel.evaluate((element) =>
      Promise.all(
        element
          .getAnimations({ subtree: true })
          .map(({ finished }) => finished.catch(() => {}))
      )
    );
    await autoContrast.evaluate((element) =>
      element.scrollIntoView({ block: "end" })
    );

    // Una casilla del panel, detrás de la capa: en el móvil la hoja es modal,
    // y el toque llegaba a la casilla.
    await button.click();
    await expect(popover).toBeVisible();
    await tapAt(
      page,
      centerOf((await autoContrast.boundingBox()) as Rect),
      isMobile
    );
    await expect(popover).toBeHidden();
    await expect(autoContrast).toBeChecked();
    await expect(panel).toBeVisible();

    // Fuera del panel: tampoco lo cierra. En el móvil, justo encima de la
    // hoja (su fondo oscuro la cerraría); en escritorio, en el lienzo, a la
    // izquierda del panel.
    const panelBox = (await panel.boundingBox()) as Rect;
    const outside = isMobile
      ? { x: panelBox.x + panelBox.width / 2, y: panelBox.y - 12 }
      : pointIn(doc, 0.1, 0.5);
    await button.click();
    await expect(popover).toBeVisible();
    await tapAt(page, outside, isMobile);
    await expect(popover).toBeHidden();
    await expect(panel).toBeVisible();
  });

  test("la vista previa del panel muestra el texto y su estilo, y el fondo cambia para que se lea", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    await tapAt(page, centerOf(where), isMobile);
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    const preview = panel.getByRole("img", { name: "Vista previa del texto" });
    const previewRect = async () => (await preview.boundingBox()) as Rect;
    // Un punto del fondo, sin letras y dentro de las esquinas redondeadas.
    const backdrop = async () => {
      const { x, y } = await previewRect();
      return screenColor(page, { x: x + 24, y: y + 10 });
    };

    // Por defecto, texto blanco en una caja negra: la caja se ve sobre blanco,
    // así que la vista previa usa el fondo blanco. La caja (negra al 50 %
    // sobre ese blanco) queda en un gris medio.
    await expect.poll(async () => isLight(await backdrop())).toBe(true);
    await expect
      .poll(async () => countPixels(page, await previewRect(), isBox))
      .toBeGreaterThan(50);

    // Sin la caja, un texto blanco («Color propio») no se vería sobre blanco: el
    // fondo se oscurece. Solo se cuentan las letras blancas bien dentro de la vista
    // previa: las esquinas redondeadas dejan ver blanco fuera de ella.
    await panel.getByRole("checkbox", { name: "Color propio" }).check();
    await panel.getByRole("checkbox", { name: "Caja de fondo" }).uncheck();
    await expect.poll(async () => isDark(await backdrop())).toBe(true);
    const insidePreview = async (): Promise<Rect> => {
      const { x, y, width, height } = await previewRect();
      return { x: x + 14, y: y + 14, width: width - 28, height: height - 28 };
    };
    await expect
      .poll(async () => countPixels(page, await insidePreview(), isWhite))
      .toBeGreaterThan(50);

    await panel.getByRole("checkbox", { name: "Degradado" }).check();
    await expect
      .poll(async () => countPixels(page, await previewRect(), isColorful))
      .toBeGreaterThan(50);
  });

  test("con el zoom al máximo, un texto nuevo no sale enorme", async ({
    page,
  }) => {
    const stage = await stageRect(page);
    await zoomToMax(page);

    const editor = await openNewText(page);
    await page.keyboard.type("Hola");
    // Se ve poco documento y el 8 % de eso (de 8 a 19 px, según la pantalla)
    // es menos que el mínimo del slider: el 2 % del documento entero, 22 px.
    // Con el documento ajustado serían 86.
    const slider = page.getByRole("slider", { name: "Tamaño del texto" });
    await expect(slider).toHaveAttribute("aria-valuetext", "22 px");
    // La letra en pantalla, la del editor por su escala: antes salía casi del
    // alto de la pantalla.
    const editorFontOnScreen = await editor.evaluate(
      (element: HTMLTextAreaElement) =>
        parseFloat(getComputedStyle(element).fontSize) *
        (element.getBoundingClientRect().width / element.offsetWidth)
    );
    expect(editorFontOnScreen).toBeLessThan(stage.height / 4);
  });

  test("un texto agrandado se edita al tamaño de uno nuevo y vuelve con su tamaño", async ({
    page,
    isMobile,
  }) => {
    // Lee muchos píxeles de pantalla: con toda la suite en paralelo, en
    // escritorio no le bastan 30 s.
    test.slow();
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    const center = centerOf(where);
    // Solo una franja por el centro del texto: medir todo el documento es
    // lento en escritorio.
    const band = centerBand(doc, where);
    // El texto se pinta en el siguiente frame: sin él, el ancho sería NaN.
    await expect.poll(() => textBoxWidth(page, band)).toBeGreaterThan(0);
    const original = await textBoxWidth(page, band);
    await tapAt(page, center, isMobile); // lo selecciona
    const slider = page.getByRole("slider", { name: "Tamaño del texto" });
    // De 86 a 99, 113, 129 y 146 px (el slider va de 22 a 270).
    for (let press = 0; press < 4; press++) await slider.press("PageUp");
    await expect
      .poll(() => textBoxWidth(page, band))
      .toBeGreaterThan(original * 1.5);
    const enlarged = await textBoxWidth(page, band);

    // Tocar el texto ya seleccionado abre su editor.
    await tapAt(page, center, isMobile);
    const editor = page.getByRole("textbox", { name: "Texto" });
    await expect(editor).toHaveValue("Hola");
    await waitForEditorAtRest(editor);
    const box = (await editor.boundingBox()) as Rect;
    // Con un margen: el de la caja se redondea a píxeles enteros.
    expect(Math.abs(box.height - where.height)).toBeLessThan(2);

    await tapAt(page, besideText(doc), isMobile);
    await expect(editor).toBeHidden();
    await expect.poll(() => textBoxWidth(page, band)).toBeCloseTo(enlarged, 0);
  });

  test("mueve el texto arrastrándolo", async ({ page, isMobile }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    const start = centerOf(where);
    // Después de `addText` se está en Dibujar: se selecciona para moverlo.
    await selectText(page, start, isMobile);

    // A un lado y a la misma altura: la barra de acciones del elemento se
    // queda debajo del texto. Más abajo no cabría y subiría encima de él, a
    // donde estaba el texto (su gris contaría como la caja).
    const target = pointIn(doc, 0.2, 0.5);
    await drag(page, [start, target], isMobile);
    await expect
      .poll(() => countPixels(page, shifted(where, start, target), isBox))
      .toBeGreaterThan(50);
    expect(await countPixels(page, where, isBox)).toBe(0);
  });

  test("el asa lateral estrecha y ensancha el texto sin partir palabras ni moverlo", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    await page.keyboard.type("Hola mundo bonito");
    await tapAt(page, belowText(doc), isMobile);
    await expect(editor).toBeHidden();
    await deselect(page, belowText(doc), isMobile);
    // Por encima de la barra del pie: en el escritorio queda dentro del
    // documento, y su gris contaría como caja.
    const area = { ...doc, height: doc.height * 0.8 };
    const oneLine = await boxBounds(page, area);
    const heightOf = (box: typeof oneLine) => box.bottom - box.top;

    /**
     * Selecciona el texto, lleva el asa derecha de su marco hasta `x` y quita
     * la selección para medir la caja sin el marco. El asa está 4 px (el
     * `padding` del marco) fuera de la caja, a media altura.
     */
    const dragRightHandle = async (from: typeof oneLine, x: number) => {
      const middle = (from.top + from.bottom) / 2;
      const center = { x: (from.left + from.right) / 2, y: middle };
      await selectText(page, center, isMobile);
      const handle = { x: from.right + 4, y: middle };
      await drag(page, [handle, { x, y: middle }], isMobile);
      await deselect(page, belowText(doc), isMobile);
      return boxBounds(page, area);
    };

    // Hasta más allá del lado izquierdo: queda una palabra por línea, sin
    // partir ninguna (tres líneas: la caja mide 0,6 + 3 × 1,3 tamaños de letra
    // de alto, y con una línea 0,6 + 1,3), y el lado izquierdo no se mueve.
    const narrow = await dragRightHandle(oneLine, oneLine.left - 60);
    const lines = heightOf(narrow) / heightOf(oneLine);
    expect(lines).toBeGreaterThan(2.1);
    expect(lines).toBeLessThan(2.7);
    expect(Math.abs(narrow.left - oneLine.left)).toBeLessThanOrEqual(2);

    // Hasta el borde del lienzo: vuelve a una línea y se queda en el ancho de
    // esa línea (más ancho, el texto se centraría en un marco mayor).
    const wide = await dragRightHandle(narrow, doc.x + doc.width - 2);
    expect(Math.abs(heightOf(wide) - heightOf(oneLine))).toBeLessThanOrEqual(2);
    expect(Math.abs(wide.left - oneLine.left)).toBeLessThanOrEqual(2);
    expect(Math.abs(wide.right - oneLine.right)).toBeLessThanOrEqual(2);

    // En su ancho máximo vuelve al automático: con más interletrado el texto
    // sigue en una línea, y al estrecharlo tampoco se parten las palabras.
    const center = {
      x: (wide.left + wide.right) / 2,
      y: (wide.top + wide.bottom) / 2,
    };
    await selectText(page, center, isMobile);
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    // Un 5 %: con más, pasaría del 90 % del lienzo y ocuparía dos líneas.
    const spacing = panel.getByRole("slider", { name: "Interletrado" });
    for (let step = 0; step < 5; step++) await spacing.press("ArrowRight");
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await deselect(page, belowText(doc), isMobile);
    const spaced = await boxBounds(page, area);
    expect(Math.abs(heightOf(spaced) - heightOf(oneLine))).toBeLessThanOrEqual(
      2
    );
    expect(spaced.right - spaced.left).toBeGreaterThan(
      (wide.right - wide.left) * 1.05
    );
    const spacedNarrow = await dragRightHandle(spaced, spaced.left - 60);
    expect(heightOf(spacedNarrow) / heightOf(narrow)).toBeCloseTo(1, 1);
    expect(spacedNarrow.right - spacedNarrow.left).toBeGreaterThan(
      (narrow.right - narrow.left) * 1.03
    );
  });

  test("mover un asa lateral de una palabra no fija su ancho: al subir el tamaño, crece entera", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    await page.keyboard.type("hola");
    await tapAt(page, belowText(doc), isMobile);
    await expect(editor).toBeHidden();
    await deselect(page, belowText(doc), isMobile);
    const area = { ...doc, height: doc.height * 0.8 };
    const before = await boxBounds(page, area);
    const center = {
      x: (before.left + before.right) / 2,
      y: (before.top + before.bottom) / 2,
    };
    const proportion = ({ left, right, top, bottom }: typeof before) =>
      (right - left) / (bottom - top);

    await selectText(page, center, isMobile);
    const handle = { x: before.right + 4, y: center.y };
    await drag(page, [handle, { x: handle.x - 20, y: center.y }], isMobile);
    const size = page.getByRole("slider", { name: /tamaño/i }).first();
    for (let step = 0; step < 40; step++) await size.press("ArrowUp");
    await deselect(page, belowText(doc), isMobile);

    // Más grande y con la misma forma: sigue en una línea.
    const after = await boxBounds(page, area);
    expect(after.right - after.left).toBeGreaterThan(
      (before.right - before.left) * 1.2
    );
    expect(proportion(after)).toBeCloseTo(proportion(before), 1);
  });

  test("al arrastrarlo, el texto se pega al borde del lienzo solo en los últimos píxeles: también puede quedar cerca", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    const area = { ...doc, height: doc.height * 0.8 };
    const right = doc.x + doc.width;
    /**
     * Lleva el lado derecho de la caja a `gap` px del borde, con el dedo. (En
     * el móvil, el slider de tamaño tapa el borde izquierdo.)
     */
    const dragNearEdge = async (gap: number) => {
      const box = await boxBounds(page, area);
      const y = (box.top + box.bottom) / 2;
      const x = (box.left + box.right) / 2;
      await selectText(page, { x, y }, isMobile);
      const end = { x: x + (right - box.right) - gap, y };
      // Pasa por otro sitio: moverlo muy poco contaría como un doble toque.
      await drag(page, [{ x, y }, { x: x - 60, y }, end], isMobile);
      await deselect(page, belowText(doc), isMobile);
      return right - (await boxBounds(page, area)).right;
    };
    expect(right - (where.x + where.width)).toBeGreaterThan(20);
    const near = await dragNearEdge(7);
    expect(near).toBeGreaterThan(2);
    expect(near).toBeLessThan(7);
    // Agarrarlo otra vez y volver con el dedo al mismo sitio no lo acerca más.
    expect(Math.abs((await dragNearEdge(near)) - near)).toBeLessThanOrEqual(1);
    expect(await dragNearEdge(0)).toBeLessThan(2);
  });

  test("con el margen de la caja al máximo, la letra al máximo del slider no hace desaparecer el texto", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    await selectText(page, centerOf(where), isMobile);
    const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
    await page.getByRole("button", { name: "Fuente y estilo" }).click();
    await panel.getByRole("slider", { name: "Margen" }).press("End");
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    // El máximo es el 25 % del lado menor del documento (1080 × 1080). Con
    // el de antes (600 px), los dos márgenes (450 px cada uno) no dejaban
    // sitio para ninguna letra en el 90 % del ancho: Konva no pintaba ninguna
    // línea y, sin líneas, tampoco la caja.
    const size = page.getByRole("slider", { name: "Tamaño del texto" });
    await size.press("End");
    await expect(size).toHaveAttribute("aria-valuetext", "270 px");
    const area = { ...doc, height: doc.height * 0.8 };
    await expect
      .poll(() => countPixels(page, area, isBox))
      .toBeGreaterThan(1000);
  });

  test("un dedo que se suelta fuera del lienzo al cerrarse el editor no hace que el siguiente arrastre gire el texto", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Solo con dedos: el ratón no pellizca");
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    await page.keyboard.type("Hola");
    const where = (await editor.boundingBox()) as Rect;

    // Con el foco en el slider de tamaño (la edición sigue), tocar fuera
    // cierra el editor al apoyar el dedo, no al soltarlo.
    const slider = page.getByRole("slider", { name: "Tamaño del texto" });
    const thumb = centerOf((await slider.boundingBox()) as Rect);
    // Algo más abajo que su valor: el slider solo recibe el foco si cambia.
    await page.touchscreen.tap(thumb.x, thumb.y + 10);
    await expect(slider).toBeFocused();
    await expect(editor).toBeVisible();

    // El dedo sigue apoyado mientras el editor se va y se suelta sobre la
    // barra del pie: el `pointerup` llega a la barra, fuera del lienzo.
    const cdp = await page.context().newCDPSession(page);
    const touchEvent = (
      type: "touchStart" | "touchMove" | "touchEnd",
      touchPoints: Point[]
    ) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await touchEvent("touchStart", [pointIn(doc, 0.5, 0.75)]);
    await expect(editor).toBeHidden();
    const bar = page.getByRole("toolbar", { name: "Herramientas de texto" });
    await touchEvent("touchMove", [
      centerOf((await bar.boundingBox()) as Rect),
    ]);
    await touchEvent("touchEnd", []);
    await cdp.detach();

    await expectFingerOnlyMovesText(page, doc, where);
  });

  test("en un iPhone, tras seleccionar lo escrito, la barra del texto vuelve a salir y un dedo solo lo mueve", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Solo con dedos");
    const doc = await documentRect(page);
    const editor = await openNewText(page);
    await page.keyboard.type("Hola");
    const where = (await editor.boundingBox()) as Rect;

    // Safari no avisa de que se levantó el dedo que seleccionó texto en un
    // campo (ni `pointerup` ni `pointercancel`): aquí, esos avisos se tiran.
    await editor.evaluate((textarea: HTMLElement) => {
      const lostPointers = new Set<number>();
      textarea.addEventListener("pointerdown", ({ pointerId }) =>
        lostPointers.add(pointerId)
      );
      const drop = (event: PointerEvent) => {
        if (lostPointers.has(event.pointerId)) event.stopImmediatePropagation();
      };
      window.addEventListener("pointerup", drop, true);
      window.addEventListener("pointercancel", drop, true);
    });
    const center = centerOf(where);
    await page.touchscreen.tap(center.x, center.y);

    // Ocultar el teclado termina la edición sin volver a tocar el lienzo.
    await editor.evaluate((textarea) => textarea.blur());
    await expect(editor).toBeHidden();
    await expect(
      page.getByRole("toolbar", { name: "Acciones del elemento" })
    ).toBeVisible();
    await expectFingerOnlyMovesText(page, doc, where);
  });

  test("al terminar de escribir tocando fuera, se sigue en modo Texto", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const editor = page.getByRole("textbox", { name: "Texto" });
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });

    // Un texto nuevo que se deja vacío desaparece, sin selección. (Se toca
    // lejos del siguiente toque: dos toques seguidos en el mismo sitio son un
    // doble toque, y el segundo no cerraría el editor.)
    await openNewText(page);
    await tapAt(page, pointIn(doc, 0.15, 0.9), isMobile);
    await expect(editor).toBeHidden();
    await expect(textButton(page)).toBeChecked();
    await expect(actions).toBeHidden();

    // Con algo escrito, el texto sigue seleccionado.
    await openNewText(page);
    await page.keyboard.type("Hola");
    await tapAt(page, belowText(doc), isMobile);
    await expect(editor).toBeHidden();
    await expect(textButton(page)).toBeChecked();
    await expect(actions).toBeVisible();

    // Después, tocar el fondo quita la selección y pasa a Dibujar.
    await tapAt(page, belowText(doc), isMobile);
    await expect(actions).toBeHidden();
    await expect(page.getByRole("radio", { name: "Dibujar" })).toBeChecked();
  });

  test("entre las barras de Dibujar y Texto solo cambia el tamaño de la cápsula", async ({
    page,
  }) => {
    // Anota, de cada transición de vista, qué se anima (menos la captura de
    // toda la página, `root`, que React oculta), con el nombre de la
    // animación, y el ancho con que empieza la cápsula.
    await page.evaluate(() => {
      const startViewTransition = document.startViewTransition.bind(document);
      const transitions: { animated: string[]; startWidth: number }[] = [];
      Object.assign(window, { footerTransitions: transitions });
      document.startViewTransition = (update) => {
        const transition = startViewTransition(update);
        void transition.ready.then(() => {
          const animated = document.getAnimations().flatMap((animation) => {
            const { pseudoElement } = animation.effect as KeyframeEffect;
            const isOurs =
              pseudoElement?.startsWith("::view-transition-") &&
              !pseudoElement.includes("(root)");
            const { animationName } = animation as CSSAnimation;
            return isOurs ? [`${pseudoElement} ${animationName}`] : [];
          });
          const group = getComputedStyle(
            document.documentElement,
            "::view-transition-group(footer-toolbar)"
          );
          // Ordenadas: el navegador no las da siempre en el mismo orden.
          transitions.push({
            animated: animated.sort(),
            startWidth: parseFloat(group.width),
          });
        });
        return transition;
      };
    });
    const transitions = () =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              footerTransitions: { animated: string[]; startWidth: number }[];
            }
          ).footerTransitions
      );
    const textTools = page.getByRole("toolbar", {
      name: "Herramientas de texto",
    });
    const drawTools = page.getByRole("toolbar", {
      name: "Herramientas de dibujo",
    });
    const widthOf = async (toolbar: Locator) =>
      (await toolbar.boundingBox())?.width ?? 0;
    // Las dos barras se llaman igual: son una sola cápsula, y su grupo pasa
    // del tamaño de una al de la otra. Lo de dentro no se anima. El botón
    // redondo («Agregar texto») entra o sale a la vez.
    const resizeFrom = (width: number, sideButton: "arrive" | "leave") => ({
      animated: [
        expect.stringMatching(
          new RegExp(
            `^::view-transition-group\\(footer-side-button\\) \\S*${sideButton}`
          )
        ),
        "::view-transition-group(footer-toolbar) -ua-view-transition-group-anim-footer-toolbar",
      ],
      startWidth: expect.closeTo(width, 0),
    });

    // De Dibujar a Texto («Texto» abre un texto nuevo) y, mientras se
    // escribe, de vuelta a Dibujar. Al apretar «Dibujar», el texto nuevo
    // vacío desaparece: la cápsula debe empezar igual con el ancho de la
    // barra de texto, no vacía y diminuta.
    const drawWidth = await widthOf(drawTools);
    await textButton(page).click();
    await expect(textTools).toBeVisible();
    await expect.poll(transitions).toEqual([resizeFrom(drawWidth, "arrive")]);
    // Con «Rellenar», en el móvil las dos barras miden lo mismo: basta con
    // que la de texto no sea la cápsula vacía de unos pocos píxeles.
    const textWidth = await widthOf(textTools);
    expect(textWidth).toBeGreaterThan(100);
    await page.getByRole("radio", { name: "Dibujar" }).click();
    await expect(drawTools).toBeVisible();
    await expect
      .poll(transitions)
      .toEqual([
        resizeFrom(drawWidth, "arrive"),
        resizeFrom(textWidth, "leave"),
      ]);
  });

  test("en un móvil estrecho, la barra sigue en una fila y se desliza con el dedo hasta su último botón", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Solo en pantallas estrechas");
    await page.setViewportSize({ width: 320, height: 700 });
    await openNewText(page);
    await page.keyboard.type("Hola");
    const bar = page.getByRole("toolbar", { name: "Herramientas de texto" });
    const addTextButton = page.getByRole("button", { name: "Agregar texto" });
    const lastButton = bar.getByRole("button", { name: "Fuente y estilo" });
    const boxOf = async (locator: Locator) =>
      (await locator.boundingBox()) as Rect;
    const rightOf = ({ x, width }: Rect) => x + width;

    const barBox = await boxOf(bar);
    const addTextBox = await boxOf(addTextButton);
    // Una fila: tan alta como el botón redondo (que aquí va sin su borde).
    expect(Math.abs(barBox.height - addTextBox.height)).toBeLessThan(3);
    expect(rightOf(await boxOf(lastButton))).toBeGreaterThan(rightOf(barBox));

    // El dedo sale de un botón: desliza la barra y no lo pulsa. Dos veces: con
    // una no llega al final.
    const start = centerOf(
      await boxOf(bar.getByRole("button", { name: /^Filtros/ }))
    );
    // A la vista: desde fuera de la barra, el dedo no la deslizaría.
    expect(start.x).toBeLessThan(rightOf(barBox));
    for (let slide = 0; slide < 2; slide++) {
      await drag(page, [start, { x: start.x - 140, y: start.y }], true);
    }
    await expect
      .poll(async () => rightOf(await boxOf(lastButton)))
      .toBeLessThan(rightOf(barBox));
    await expect(page.getByRole("radiogroup", { name: "Filtros" })).toHaveCount(
      0
    );
    expect(await boxOf(addTextButton)).toEqual(addTextBox);
    // Sigue escribiendo.
    await expect(page.getByRole("textbox", { name: "Texto" })).toBeFocused();
  });

  test("lo escrito mientras se prepara la transición de la barra se guarda", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    // Escribe «Hola» justo cuando empieza la transición de la barra (al
    // apretar «Texto»), antes de que el navegador la actualice: en ese
    // momento React no atiende los eventos.
    await page.evaluate(() => {
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value"
      )?.set;
      const startViewTransition = document.startViewTransition.bind(document);
      document.startViewTransition = (update) => {
        const transition = startViewTransition(update);
        const editor = document.querySelector("textarea");
        if (editor && setValue) {
          Object.assign(window, { emptyEditorWidth: editor.offsetWidth });
          queueMicrotask(() => {
            setValue.call(editor, "Hola");
            editor.dispatchEvent(new Event("input", { bubbles: true }));
          });
        }
        return transition;
      };
    });
    await textButton(page).click();
    const editor = page.getByRole("textbox", { name: "Texto" });
    await expect(editor).toHaveValue("Hola");
    // El editor se ajusta a lo escrito: le ha llegado.
    const emptyWidth = await page.evaluate(
      () => (window as unknown as { emptyEditorWidth: number }).emptyEditorWidth
    );
    await expect
      .poll(() =>
        editor.evaluate((element: HTMLTextAreaElement) => element.offsetWidth)
      )
      .toBeGreaterThan(emptyWidth * 1.5);

    // Al terminar, el texto queda seleccionado, con su barra. Si lo escrito
    // no hubiera llegado al borrador, se guardaría vacío y desaparecería.
    await tapAt(page, pointIn(doc, 0.5, 0.9), isMobile);
    await expect(editor).toBeHidden();
    await expect(
      page.getByRole("toolbar", { name: "Herramientas de texto" })
    ).toBeVisible();
  });

  test("la barra de Texto solo sale con un texto seleccionado", async ({
    page,
    isMobile,
  }) => {
    const toolbar = page.getByRole("toolbar", {
      name: "Herramientas de texto",
    });
    await expect(toolbar).toBeHidden();

    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    // `addText` lo deja sin seleccionar, en Dibujar.
    await expect(toolbar).toBeHidden();
    await expect(page.getByRole("radio", { name: "Dibujar" })).toBeChecked();

    await tapAt(page, centerOf(where), isMobile);
    await expect(toolbar).toBeVisible();
  });

  test("debajo del texto seleccionado, «Duplicar» hace una copia y «Eliminar» la quita; al arrastrar, la barra se oculta", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(actions).toBeHidden();
    // «Eliminar» ya no está en la barra de abajo.
    await expect(
      page
        .getByRole("toolbar", { name: "Herramientas de texto" })
        .getByRole("button", { name: "Eliminar" })
    ).toHaveCount(0);

    // Seleccionado, la barra sale centrada debajo del texto.
    const start = centerOf(where);
    await tapAt(page, start, isMobile);
    await expect(actions).toBeVisible();
    const bar = (await actions.boundingBox()) as Rect;
    expect(bar.y).toBeGreaterThan(where.y + where.height);
    expect(Math.abs(bar.x + bar.width / 2 - start.x)).toBeLessThan(4);

    // La copia sale un poco más abajo y a la derecha, seleccionada y encima:
    // se puede arrastrar a otro sitio.
    const duplicate = actions.getByRole("button", { name: "Duplicar" });
    if (isMobile) {
      // Con el dedo, responde también un poco fuera del botón.
      const { x, y } = (await duplicate.boundingBox()) as Rect;
      await page.touchscreen.tap(x - 3, y - 4);
    } else {
      await duplicate.click();
    }
    const copyStart = { x: start.x + 24, y: start.y + 24 };
    const target = pointIn(doc, 0.5, 0.75);
    if (isMobile) {
      await drag(page, [copyStart, target], true);
    } else {
      await page.mouse.move(copyStart.x, copyStart.y);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 8 });
      await expect(actions).toBeHidden();
      await page.mouse.up();
    }
    await expect(actions).toBeVisible();
    const copy = shifted(where, start, target);
    await expect.poll(() => countPixels(page, copy, isBox)).toBeGreaterThan(50);
    expect(await countPixels(page, where, isBox)).toBeGreaterThan(50);

    // «Eliminar» quita la copia (la seleccionada) y el original se queda.
    await actions.getByRole("button", { name: "Eliminar" }).click();
    await expect(actions).toBeHidden();
    await expect.poll(() => countPixels(page, copy, isBox)).toBe(0);
    expect(await countPixels(page, where, isBox)).toBeGreaterThan(50);
  });

  test("la barra del elemento seleccionado sigue a la vista con las barras ocultas", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    await tapAt(page, centerOf(where), isMobile);
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(actions).toBeVisible();

    await page.getByRole("button", { name: "Ocultar las barras" }).click();
    await expect(
      page.getByRole("toolbar", { name: "Herramientas de texto" })
    ).toBeHidden();
    await expect(actions).toBeVisible();
  });

  test("Ctrl+D duplica el texto seleccionado", async ({ page, isMobile }) => {
    test.skip(isMobile, "Solo con teclado físico");
    const doc = await documentRect(page);
    const where = await addText(page, doc, false);
    const start = centerOf(where);
    await tapAt(page, start, false);
    await page.keyboard.press("Control+d");

    // La copia, encima del original y seleccionada, se lleva a otro sitio.
    const target = pointIn(doc, 0.5, 0.75);
    await drag(page, [{ x: start.x + 24, y: start.y + 24 }, target], false);
    const copy = shifted(where, start, target);
    await expect.poll(() => countPixels(page, copy, isBox)).toBeGreaterThan(50);
    expect(await countPixels(page, where, isBox)).toBeGreaterThan(50);
  });

  test("con «Fondo líquido», las cajas de dos textos se funden al acercarse", async ({
    page,
    isMobile,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, isMobile);
    // Sobre el lienzo blanco, la caja (negra y semitransparente) se ve gris.
    const start = centerOf(where);
    // Una fila del margen de arriba de las cajas, sin letras, desde un poco a
    // la izquierda del texto (más a la izquierda, en el móvil, está el slider
    // de tamaño).
    const row = start.y - where.height * 0.4;
    const spansInRow = () =>
      boxSpans(page, row, start.x - doc.width / 4, doc.x + doc.width);
    // La caja se mide pintada: el editor (`where`) se mide al escribir y
    // puede no haber crecido aún con lo escrito.
    await expect.poll(async () => (await spansInRow()).length).toBe(1);
    const [box] = await spansInRow();
    const boxWidth = box.end - box.start;

    await selectText(page, start, isMobile);
    const gooey = page.getByRole("button", { name: "Fondo líquido" });
    await gooey.click();
    await expect(gooey).toHaveAttribute("aria-pressed", "true");

    // La copia también lo tiene. Se lleva a la derecha, con un hueco de un
    // alto de caja: ahí no se tocan.
    await page
      .getByRole("toolbar", { name: "Acciones del elemento" })
      .getByRole("button", { name: "Duplicar" })
      .click();
    let copyCenter = { x: start.x + 24, y: start.y + 24 };
    const moveCopyAfterGap = async (gap: number) => {
      const to = { x: box.end + gap + boxWidth / 2, y: start.y };
      await drag(page, [copyCenter, to], isMobile);
      copyCenter = to;
    };
    await moveCopyAfterGap(where.height);
    await expect.poll(async () => (await spansInRow()).length).toBe(2);
    const [, copy] = await spansInRow();
    const farGap = { x: (box.end + copy.start) / 2, y: row };
    expect(isWhite(await screenColor(page, farGap))).toBe(true);

    // Con un hueco pequeño, un puente lo rellena. Se mira cerca del original,
    // lejos del marco de selección de la copia y de sus asas.
    const smallGap = where.height * 0.2;
    await moveCopyAfterGap(smallGap);
    const nearGap = {
      x: box.end + smallGap * 0.3,
      y: start.y + where.height * 0.25,
    };
    await expect
      .poll(async () => isBox(await screenColor(page, nearGap)))
      .toBe(true);

    // Sin el efecto en la copia (la seleccionada), el hueco vuelve.
    await gooey.click();
    await expect(gooey).toHaveAttribute("aria-pressed", "false");
    await expect
      .poll(async () => isWhite(await screenColor(page, nearGap)))
      .toBe(true);
  });
});

test("con «Fondo desenfocado», la caja desenfoca la foto en el lienzo y en la imagen exportada", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await fakeShareSheet(page);
  await openPhoto(page);
  const photo = await photoRect(page);
  const where = await addText(page, photo, isMobile);
  // Una fila del margen de arriba de la caja, sin letras, alrededor del borde
  // de la foto (mitad negra y mitad blanca). La caja negra al 50 % deja el
  // blanco en gris: con el borde nítido, no hay tonos intermedios.
  const row: Rect = {
    x: photo.x + photo.width / 2 - where.width * 0.3,
    y: centerOf(where).y - where.height * 0.4,
    width: where.width * 0.6,
    height: 1,
  };
  const isBetween = ({ r }: Rgba) => r > 15 && r < 112;
  await expect.poll(() => countPixels(page, row, isBetween)).toBeLessThan(4);

  await selectText(page, centerOf(where), isMobile);
  const blur = page.getByRole("button", { name: "Fondo desenfocado" });
  await blur.click();
  await expect(blur).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => countPixels(page, row, isBetween)).toBeGreaterThan(5);
  await deselect(page, belowText(photo), isMobile);
  const onScreen = await screenPixels(page, row);

  // En el archivo, los mismos tonos en los mismos puntos.
  const { bytes } = await exportImage(page, isMobile);
  const image = await readPng(page, bytes);
  const scale = image.width / photo.width;
  for (const fraction of [0.1, 0.35, 0.5, 0.65, 0.9]) {
    const x = Math.floor(onScreen.width * fraction);
    const inImage = image.at(
      Math.floor(
        (row.x + (row.width * (x + 0.5)) / onScreen.width - photo.x) * scale
      ),
      Math.floor((row.y + 0.5 - photo.y) * scale)
    );
    expect(Math.abs(inImage.r - onScreen.at(x, 0).r)).toBeLessThan(12);
  }
});

test("un filtro cambia las letras y no su caja: se mueve en el lienzo, y sale en la imagen exportada", async ({
  page,
  isMobile,
}) => {
  if (isMobile) await fakeShareSheet(page);
  await openBlankCanvas(page);
  const doc = await documentRect(page);
  const where = await addText(page, doc, isMobile);
  // Las letras de «Píxel», naranjas: con el color automático usa el suyo.
  const isPixelOrange = ({ r, g, b }: Rgba) =>
    r > 200 && g > 60 && g < 200 && b < 90;
  // El margen de la izquierda de la caja, donde no llegan las letras.
  const boxEdge = { x: where.x + 4, y: centerOf(where).y };
  await expect
    .poll(async () => isBox(await screenColor(page, boxEdge)))
    .toBe(true);
  const boxColor = await screenColor(page, boxEdge);
  expect(await countPixels(page, where, isPixelOrange)).toBe(0);

  await selectText(page, centerOf(where), isMobile);
  const row = await openTextRow(page, "Filtros");
  await row.getByRole("radio", { name: "Píxel" }).click();
  // Abierta, taparía el punto del lienzo que se toca para quitar la selección.
  await page.getByRole("button", { name: "Filtros: Píxel" }).click();
  await expect(row).toBeHidden();
  await deselect(page, belowText(doc), isMobile);
  await expect
    .poll(() => countPixels(page, where, isPixelOrange))
    .toBeGreaterThan(50);
  expect(await screenColor(page, boxEdge)).toEqual(boxColor);

  const shot = () => page.screenshot({ clip: where });
  const first = await shot();
  await expect.poll(async () => (await shot()).equals(first)).toBe(false);

  const { bytes } = await exportImage(page, isMobile);
  const image = await readPng(page, bytes);
  const scale = image.width / doc.width;
  const toImage = (x: number, y: number) =>
    image.at(Math.floor((x - doc.x) * scale), Math.floor((y - doc.y) * scale));
  expect(toImage(boxEdge.x, boxEdge.y)).toEqual(boxColor);
  // En toda la caja: cuánto naranja hay en una sola fila depende de la fuente
  // del sistema, que en la CI es otra.
  let orange = 0;
  for (let y = where.y; y < where.y + where.height; y++) {
    for (let x = where.x; x < where.x + where.width; x++) {
      if (isPixelOrange(toImage(x, y))) orange++;
    }
  }
  expect(orange).toBeGreaterThan(50);
});

test("una animación: el texto entra al elegirla, al pulsarla otra vez y con ▶, y queda como estaba", async ({
  page,
  isMobile,
}) => {
  await openBlankCanvas(page);
  const doc = await documentRect(page);
  const where = await addText(page, doc, isMobile);
  await selectText(page, centerOf(where), isMobile);
  const row = await openTextRow(page, "Animación");
  const noAnimation = row.getByRole("radio", { name: "Sin animación" });
  await expect(noAnimation).toBeChecked();

  const shot = () => page.screenshot({ clip: where });
  // La fila y la barra del texto aparecen con una transición.
  let still = await shot();
  await expect
    .poll(async () => {
      const previous = still;
      still = await shot();
      return still.equals(previous);
    })
    .toBe(true);
  const isStill = async () => (await shot()).equals(still);
  const typewriter = row.getByRole("radio", { name: "Máquina de escribir" });
  const play = page
    .getByRole("toolbar", { name: "Acciones del elemento" })
    .getByRole("button", { name: "Reproducir" });
  await expect(play).toBeHidden();
  for (const button of [typewriter, typewriter, play]) {
    await button.click();
    await expect.poll(isStill, { intervals: [50] }).toBe(false);
    await expect.poll(isStill).toBe(true);
  }
  await expect(play).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Animación: Máquina de escribir" })
  ).toBeVisible();

  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(noAnimation).toBeChecked();
});

test("mientras se escribe, al elegir una animación el texto entra en el editor sin perder el foco, y escribir lo deja entero", async ({
  page,
}) => {
  await openBlankCanvas(page);
  const editor = await openNewText(page);
  // Tarda unos 3 s en entrar letra a letra.
  await page.keyboard.type("Hola qué tal estás ".repeat(3));
  const where = (await editor.boundingBox()) as Rect;
  // Blancas sobre su caja negra; el cursor del editor es azul.
  const letters = () =>
    countPixels(page, where, ({ r, g, b }) => r > 200 && g > 200 && b > 200);
  await expect.poll(letters).toBeGreaterThan(200);
  const whole = await letters();

  const row = await openTextRow(page, "Animación");
  const typewriter = row.getByRole("radio", { name: "Máquina de escribir" });
  await typewriter.click();
  await expect.poll(letters, { intervals: [50] }).toBeLessThan(whole * 0.5);
  await expect(editor).toBeFocused();
  await expect.poll(letters).toBe(whole);

  await typewriter.click();
  await expect.poll(letters, { intervals: [50] }).toBeLessThan(whole * 0.5);
  await page.keyboard.type("y tú");
  await expect.poll(letters, { timeout: 1000 }).toBeGreaterThanOrEqual(whole);
  await expect(editor).toHaveValue(/y tú$/);
});

test("en «Fuente y estilo», «Animación» la pone y cambia cómo entra: la vista previa lo enseña, con la caja creciendo con el texto", async ({
  page,
  isMobile,
}) => {
  await openBlankCanvas(page);
  const doc = await documentRect(page);
  const editor = await openNewText(page);
  await page.keyboard.type("Hola qué tal estás");
  await tapAt(page, belowText(doc), isMobile);
  await expect(editor).toBeHidden();

  await page.getByRole("button", { name: "Fuente y estilo" }).click();
  const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
  const section = panel.getByRole("region", { name: "Animación" });
  await section.getByRole("checkbox").check();
  await expect(section.getByRole("status")).toHaveText(/^Pop entra en \d/);
  await section.getByRole("radio", { name: "Lenta" }).click();

  const preview = panel.getByRole("img", { name: "Vista previa del texto" });
  // Una franja por el medio: las esquinas de la vista previa son redondas, y
  // detrás está el panel, oscuro como la caja.
  const previewBoxWidth = async () => {
    const area = (await preview.boundingBox()) as Rect;
    return textBoxWidth(page, centerBand(area, area));
  };
  // La caja fija está entera también mientras entra el texto.
  const whole = await previewBoxWidth();
  await section.getByRole("radio", { name: "Crece con el texto" }).click();
  await expect
    .poll(previewBoxWidth, { intervals: [50] })
    .toBeLessThan(whole * 0.8);
  await expect.poll(previewBoxWidth).toBe(whole);
});

test("al exportar, un texto con animación entra en el video y en la imagen sale completo", async ({
  page,
  isMobile,
}) => {
  // Componer y codificar 450 fotogramas tarda más que un test normal.
  test.setTimeout(120_000);
  if (isMobile) await fakeShareSheet(page);
  await openBlankCanvas(page);
  const doc = await documentRect(page);
  const where = await addText(page, doc, isMobile);
  await selectText(page, centerOf(where), isMobile);
  const row = await openTextRow(page, "Animación");
  await row.getByRole("radio", { name: "Pop" }).click();

  // Una línea que cruza las letras, sin salirse de su caja negra.
  const scale = 1080 / doc.width;
  const y = Math.round((centerOf(where).y - doc.y) * scale);
  const acrossLetters = Array.from({ length: 60 }, (_, index) => ({
    x: Math.round(
      (where.x + where.width * (0.2 + index / 100) - doc.x) * scale
    ),
    y,
  }));
  const { bytes } = await exportVideo(page, isMobile, { frameRate: 30 });
  const video = await readVideo(page, bytes, {
    times: [0, 3],
    points: acrossLetters,
  });
  const [atStart, atRest] = video.colors;
  expect(atStart.every(isDark)).toBe(true);
  expect(atRest.some(isWhite)).toBe(true);

  // La hoja de compartir falsa guarda el último archivo: que no sea el video.
  await page.evaluate(() => {
    window.__shared = undefined;
  });
  const image = await exportImage(page, isMobile);
  const pixels = await readPng(page, image.bytes);
  expect(acrossLetters.some(({ x, y }) => isWhite(pixels.at(x, y)))).toBe(true);
});

test.describe("Texto con dos dedos", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, "El pellizco con dos dedos es del móvil");
    await openBlankCanvas(page);
  });

  test("pellizcar el texto seleccionado lo agranda, sin zoom ni abrir su editor", async ({
    page,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, true);
    const center = centerOf(where);
    await selectText(page, center, true);
    const before = await textBoxWidth(page, centerBand(doc, where));

    await pinch(page, center, 40, 120);

    await expect
      .poll(() => textBoxWidth(page, centerBand(doc, where)))
      .toBeGreaterThan(before * 2);
    await expectNoZoom(page, doc);
    await expect(page.getByRole("textbox", { name: "Texto" })).toBeHidden();
  });

  test("el pellizco pega el texto al centro del lienzo, como el arrastre", async ({
    page,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, true);
    const center = centerOf(where);
    await selectText(page, center, true);
    // Un texto nuevo sale centrado en horizontal (en vertical, no).
    const before = await boxBounds(page, centerBand(doc, where));

    // Los dos dedos lo mueven 3 px (a menos de 4 px, el imán lo deja en la
    // línea; más lejos, lo suelta poco a poco).
    const cdp = await page.context().newCDPSession(page);
    const fingersAt = (offset: number) => [
      { x: center.x - 30 + offset, y: center.y + offset, id: 0 },
      { x: center.x + 30 + offset, y: center.y + offset, id: 1 },
    ];
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: fingersAt(0),
    });
    for (let offset = 1; offset <= 3; offset++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: fingersAt(offset),
      });
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await cdp.detach();

    const after = await boxBounds(page, centerBand(doc, where));
    expect(Math.abs(after.left - before.left)).toBeLessThanOrEqual(1);
  });

  test("un dedo arrastra el texto y un segundo dedo, fuera de él, lo agranda", async ({
    page,
  }) => {
    const doc = await documentRect(page);
    const where = await addText(page, doc, true);
    const center = centerOf(where);
    // Después de `addText` se está en Dibujar, donde un dedo dibujaría.
    await selectText(page, center, true);
    const before = await textBoxWidth(page, centerBand(doc, where));

    const cdp = await page.context().newCDPSession(page);
    const touch = (
      type: "touchStart" | "touchMove" | "touchEnd",
      points: Point[]
    ) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map((point, id) => ({ ...point, id })),
      });
    // El primer dedo arrastra el texto un poco, sin soltarlo.
    let first = { x: center.x - 10, y: center.y };
    await touch("touchStart", [first]);
    for (let step = 1; step <= 5; step++) {
      first = { x: center.x - 10 - step * 2, y: center.y };
      await touch("touchMove", [first]);
    }
    // El segundo dedo cae fuera del texto y los dos se separan.
    const second = { x: center.x + 80, y: center.y };
    await touch("touchStart", [first, second]);
    for (let step = 1; step <= 12; step++) {
      await touch("touchMove", [
        { x: first.x - step * 8, y: first.y },
        { x: second.x + step * 8, y: second.y },
      ]);
    }
    await touch("touchEnd", []);
    await cdp.detach();

    await expect
      .poll(() => textBoxWidth(page, centerBand(doc, where)))
      .toBeGreaterThan(before * 2);
    await expectNoZoom(page, doc);
  });
});

/** Cuánto se diferencian dos colores (el canal que más cambia). */
const colorChange = (a: Rgba, b: Rgba) =>
  Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

test("mientras se escribe, una capa tapa el lienzo, y al terminar se quita", async ({
  page,
  isMobile,
}) => {
  // Con la caja de fondo por defecto, la capa es oscura: el lienzo en blanco
  // se oscurece.
  await openBlankCanvas(page);
  const doc = await documentRect(page);
  // Por debajo del editor y por encima de la barra de abajo.
  const probe = pointIn(doc, 0.3, 0.7);
  const before = await screenColor(page, probe);

  const editor = await openNewText(page);
  await expect
    .poll(async () => colorChange(await screenColor(page, probe), before))
    .toBeGreaterThan(30);

  await page.keyboard.type("Hola");
  // Tocar la capa confirma el texto.
  await tapAt(page, probe, isMobile);
  await expect(editor).toBeHidden();
  await expect
    .poll(async () => colorChange(await screenColor(page, probe), before))
    .toBeLessThan(5);
});

test("mientras se escribe, el editor dibuja el texto como el lienzo: con degradado, también el contorno", async ({
  page,
}) => {
  await openBlankCanvas(page);
  const editor = await openNewText(page);
  await page.keyboard.type("Hola");

  // Sin caja, con degradado y con el contorno, que es negro (el de un texto
  // nuevo, blanco sobre su caja negra; quitar la caja no lo cambia).
  await page.getByRole("button", { name: "Fuente y estilo" }).click();
  const panel = page.getByRole("dialog", { name: "Fuente y estilo" });
  await panel.getByRole("checkbox", { name: "Caja de fondo" }).uncheck();
  await panel.getByRole("checkbox", { name: "Degradado" }).check();
  await panel.getByRole("checkbox", { name: "Contorno" }).check();
  await panel.getByRole("button", { name: "Cerrar" }).click();
  await expect(panel).toBeHidden();
  await expect(editor).toBeFocused();

  // El dibujo debajo del textarea (el textarea tiene las letras
  // transparentes): las letras de colores y, alrededor, el contorno negro.
  const paintedPixels = () =>
    editor.evaluate((textarea) => {
      const canvas = textarea.parentElement?.querySelector("canvas");
      const context = canvas?.getContext("2d");
      if (!canvas || !context) return { colorful: 0, black: 0 };
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let colorful = 0;
      let black = 0;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, alpha] = [
          data[i],
          data[i + 1],
          data[i + 2],
          data[i + 3],
        ];
        if (alpha < 200) continue;
        if (Math.max(r, g, b) - Math.min(r, g, b) > 60) colorful++;
        else if (Math.max(r, g, b) < 25) black++;
      }
      return { colorful, black };
    });
  await expect
    .poll(async () => (await paintedPixels()).colorful)
    .toBeGreaterThan(50);
  expect((await paintedPixels()).black).toBeGreaterThan(50);
});

test("mientras se escribe, la caja de fondo sigue cada línea: la corta no lleva la caja de la larga", async ({
  page,
}) => {
  // Con la caja de fondo por defecto (negra al 50 %), la capa es oscura y la
  // caja se ve encima.
  await openBlankCanvas(page);
  const doc = await documentRect(page);
  const editor = await openNewText(page);
  await page.keyboard.type("Hola mundo");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Hi");
  const box = (await editor.boundingBox()) as Rect;

  // Junto al borde izquierdo, dentro del margen (antes de la primera letra):
  // en la línea larga hay caja; en la corta, centrada, solo la capa.
  const besideEdge = (heightRatio: number) => ({
    x: box.x + box.width * 0.04,
    y: box.y + box.height * heightRatio,
  });
  const backdrop = await screenColor(page, pointIn(doc, 0.3, 0.7));
  await expect
    .poll(async () =>
      colorChange(await screenColor(page, besideEdge(0.25)), backdrop)
    )
    .toBeGreaterThan(40);
  expect(
    colorChange(await screenColor(page, besideEdge(0.75)), backdrop)
  ).toBeLessThan(10);
});

test("«Texto» del selector de modo agrega un texto; mientras se escribe, solo termina la edición", async ({
  page,
}) => {
  await openBlankCanvas(page);
  const editor = page.getByRole("textbox", { name: "Texto" });

  // Desde Dibujar: pasa a modo Texto y abre el editor de un texto nuevo.
  await openNewText(page);
  await expect(textButton(page)).toBeChecked();
  await expect(editor).toHaveValue("");
  await page.keyboard.type("Hola");

  // Mientras se escribe, no abre otro: guarda «Hola» y termina.
  await textButton(page).click();
  await expect(editor).toBeHidden();

  // Ya en modo Texto, vuelve a agregar uno.
  await textButton(page).click();
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue("");
});

test.describe("Texto con el teclado del móvil", () => {
  /** Alto del teclado falso, en píxeles (como el de un móvil, con sugerencias). */
  const KEYBOARD_HEIGHT = 340;

  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(!isMobile, "El teclado virtual es del móvil");
    await fakeKeyboard(page);
    await openBlankCanvas(page);
  });

  test("un texto largo no queda debajo del teclado: el editor sube y, si no cabe, se desplaza por dentro", async ({
    page,
  }) => {
    const editor = await openNewText(page);
    const keyboardTop = await setKeyboardHeight(page, KEYBOARD_HEIGHT);
    const editorBox = async () => (await editor.boundingBox()) as Rect;

    // Unas líneas: el editor sube para que la última se vea.
    await page.keyboard.insertText("Una línea\n".repeat(6));
    let box = await editorBox();
    expect(box.y + box.height).toBeLessThanOrEqual(keyboardTop);
    expect(box.y).toBeGreaterThanOrEqual(0);

    // Muchas más: no cabe ni subiendo; se desplaza dentro y se ve el final.
    await page.keyboard.insertText("Otra línea\n".repeat(20));
    box = await editorBox();
    expect(box.y + box.height).toBeLessThanOrEqual(keyboardTop);
    expect(box.y).toBeGreaterThanOrEqual(0);
    const scroll = await editor.evaluate((textarea: HTMLTextAreaElement) => ({
      top: textarea.scrollTop,
      hidden: textarea.scrollHeight - textarea.clientHeight,
    }));
    expect(scroll.hidden).toBeGreaterThan(0);
    // Al final: lo que queda oculto es lo de arriba.
    expect(scroll.top).toBeGreaterThanOrEqual(scroll.hidden - 1);
  });
});

test.describe("Transición del editor de texto", () => {
  test.beforeEach(async ({ page }) => {
    await openBlankCanvas(page);
  });

  test("un texto nuevo se abre sin transición; al volver a editarlo, el editor sale del texto y, al terminar, vuelve a él", async ({
    page,
    isMobile,
  }) => {
    const editor = page.getByRole("textbox", { name: "Texto" });
    // Se anima el editor entero: el padre del textarea.
    const animations = () =>
      editor.evaluate(
        (element) => element.parentElement?.getAnimations().length
      );
    const editorCenterX = async () => {
      const box = (await editor.boundingBox()) as Rect;
      return box.x + box.width / 2;
    };

    // Antes de abrir el editor: su capa oscurece el documento.
    const doc = await documentRect(page);

    // Un texto nuevo aparece directamente en el editor.
    await textButton(page).click();
    await expect(editor).toBeFocused();
    expect(await animations()).toBe(0);
    await waitForFooterToolbar(page, "Herramientas de texto");
    await page.keyboard.type("Hola");
    const where = (await editor.boundingBox()) as Rect;
    await tapAt(page, pointIn(doc, 0.5, 0.9), isMobile);
    await expect(editor).toBeHidden();

    // Se lleva lejos del sitio del editor, para ver de dónde sale. Al tocar
    // fuera sigue seleccionado, en modo Texto: se puede arrastrar ya.
    const start = centerOf(where);
    const far = pointIn(doc, 0.75, 0.8);
    await drag(page, [start, far], isMobile);
    const moved = shifted(where, start, far);
    await expect
      .poll(() => countPixels(page, moved, isBox))
      .toBeGreaterThan(50);

    // A cámara lenta (× 0,05, veinte veces más lenta): se puede mirar a mitad
    // de camino, por lento que vaya el equipo.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Animation.enable");
    const setSpeed = (playbackRate: number) =>
      cdp.send("Animation.setPlaybackRate", { playbackRate });
    await setSpeed(0.05);

    // Tras arrastrarlo ya está seleccionado: un toque (o doble clic) lo edita.
    if (isMobile) await tapAt(page, far, true);
    else await page.mouse.dblclick(far.x, far.y);
    await expect(editor).toBeFocused();
    // En el móvil dura el doble: allí la misma transición se ve muy rápida.
    expect(
      await editor.evaluate(
        (element) =>
          element.parentElement?.getAnimations()[0].effect?.getTiming().duration
      )
    ).toBe(isMobile ? 440 : 220);
    const stage = await stageRect(page);
    const restX = stage.x + stage.width / 2;
    // Empieza cerca del texto, no en su sitio (centrado).
    const enteringX = await editorCenterX();
    expect(Math.abs(enteringX - far.x)).toBeLessThan(
      Math.abs(enteringX - restX)
    );
    await setSpeed(1);
    await waitForEditorAtRest(editor);
    expect(Math.abs((await editorCenterX()) - restX)).toBeLessThan(3);

    // Al terminar, vuelve al texto: el editor sigue en pantalla, moviéndose.
    await setSpeed(0.05);
    await tapAt(page, pointIn(doc, 0.15, 0.15), isMobile);
    expect(await animations()).toBeGreaterThan(0);
    await expect(editor).toBeVisible();
    await setSpeed(1);
    // Al llegar, se va y el texto del lienzo vuelve a verse en su sitio.
    await expect(editor).toBeHidden();
    await expect
      .poll(() => countPixels(page, moved, isBox))
      .toBeGreaterThan(50);
    await cdp.detach();
  });
});
