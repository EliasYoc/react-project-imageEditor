import { expect, test, type Page } from "@playwright/test";
import {
  countPixels,
  documentRect,
  drag,
  exportVideo,
  fakeShareSheet,
  insertedPanel,
  isWhite,
  openBlankCanvas,
  pointIn,
  readVideo,
  screenPixels,
  tapAt,
  type Rect,
  type Rgba,
} from "./helpers";

/** El naranja del fondo de «Soleado». */
const isSunnyOrange = ({ r, g, b }: Rgba) =>
  r > 200 && g > 70 && g < 200 && b < 110;

/** La caja de lo naranja de «Soleado» dentro de `rect` (el sticker), en la pantalla. */
async function sunnyBox(page: Page, rect: Rect): Promise<Rect> {
  const pixels = await screenPixels(page, rect);
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let y = 0; y < pixels.height; y++) {
    for (let x = 0; x < pixels.width; x++) {
      if (!isSunnyOrange(pixels.at(x, y))) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  return {
    x: rect.x + left,
    y: rect.y + top,
    width: right - left + 1,
    height: bottom - top + 1,
  };
}

/**
 * Donde va la temperatura: abajo a la izquierda del sticker, sin llegar a las
 * esquinas redondeadas ni a las asas de la selección. En «Soleado», lo blanco
 * de ahí es la temperatura.
 */
const temperatureArea = (sticker: Rect): Rect => ({
  x: sticker.x + sticker.width * 0.12,
  y: sticker.y + sticker.height * 0.55,
  width: sticker.width * 0.48,
  height: sticker.height * 0.33,
});

/** Los píxeles blancos donde va la temperatura del sticker de `doc`. */
const countTemperaturePixels = async (page: Page, doc: Rect) =>
  countPixels(page, temperatureArea(await sunnyBox(page, doc)), isWhite);

/** «Insertar» → «Clima»: abre su panel. */
async function addWeather(page: Page) {
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Clima" }).click();
  return insertedPanel(page, "Clima");
}

test.describe("Clima", () => {
  test("en escritorio solo hay un panel abierto, y tocar otro sticker abre el suyo", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "En el móvil la hoja es modal: no se llega a otro");
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const weatherPanel = await addWeather(page);
    // Se mueve con el panel abierto, para que no lo tape la hora. Se busca
    // fuera del panel, que cubre parte del documento y también lo muestra.
    const panelBox = (await weatherPanel.boundingBox()) as Rect;
    const besidePanel = { ...doc, width: Math.floor(panelBox.x - doc.x) - 20 };
    await expect
      .poll(() => countPixels(page, besidePanel, isSunnyOrange))
      .toBeGreaterThan(500);
    const center = pointIn(await sunnyBox(page, besidePanel), 0.5, 0.5);
    // Arriba y a la izquierda: su barra de botones tampoco tapa la hora.
    const corner = { x: center.x - 130, y: center.y - 150 };
    await drag(page, [center, corner], isMobile);
    const aroundCorner = {
      x: corner.x - 40,
      y: corner.y - 40,
      width: 80,
      height: 80,
    };
    await expect
      .poll(() => countPixels(page, aroundCorner, isSunnyOrange))
      .toBeGreaterThan(500);

    await page.getByRole("button", { name: "Insertar", exact: true }).click();
    await page.getByRole("button", { name: "Hora" }).click();
    const timePanel = page.getByRole("dialog", { name: "Hora" });
    await expect(timePanel).toBeVisible();
    await expect(weatherPanel).toBeHidden();

    await tapAt(page, corner, isMobile);
    await expect(timePanel).toBeHidden();
    await expect(weatherPanel.getByLabel("Temperatura")).toHaveValue("24");
    // Con los paneles cerrados, tocar uno solo lo selecciona.
    await weatherPanel.getByRole("button", { name: "Cerrar" }).click();
    await tapAt(page, center, isMobile);
    await expect(
      page.getByRole("button", { name: "Editar la hora" })
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("tocarlo ya seleccionado pasa al siguiente diseño, y su panel se abre con el lápiz", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const panel = await addWeather(page);
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect
      .poll(() => countPixels(page, doc, isSunnyOrange))
      .toBeGreaterThan(500);

    const center = pointIn(await sunnyBox(page, doc), 0.5, 0.5);
    const orangeBefore = await countPixels(page, doc, isSunnyOrange);
    await tapAt(page, center, isMobile);
    // «Sol y nubes» es azul: solo le queda naranja en el sol.
    await expect
      .poll(() => countPixels(page, doc, isSunnyOrange))
      .toBeLessThan(orangeBefore / 3);
    await expect(panel).toBeHidden();
    await page.getByRole("button", { name: "Editar el clima" }).click();
    await expect(
      panel.getByRole("radio", { name: "Sol y nubes" })
    ).toBeChecked();
  });

  test("«Clima» lo pinta en el lienzo; 30 °C pasa a 86 °F y vuelve a 30; otra vez «Clima» edita el mismo; con −11 °C o vacío, sale sin temperatura", async ({
    page,
  }) => {
    // Abre el panel cuatro veces y lee muchos píxeles: en la CI, sin GPU, no le
    // bastan 30 s.
    test.slow();
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const panel = await addWeather(page);
    const temperature = panel.getByLabel("Temperatura");
    await expect(temperature).toHaveValue("24");

    // No deja escribir más de lo permitido: en °C, hasta 60.
    await temperature.fill("");
    await temperature.pressSequentially("70");
    await expect(temperature).toHaveValue("7");

    await temperature.fill("30");
    await panel.getByRole("radio", { name: "°F" }).click();
    await expect(temperature).toHaveValue("86");
    await panel.getByRole("radio", { name: "°C" }).click();
    await expect(temperature).toHaveValue("30");

    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect
      .poll(() => countPixels(page, doc, isSunnyOrange))
      .toBeGreaterThan(500);
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(actions.getByRole("button", { name: "Voltear" })).toHaveCount(
      0
    );
    await expect(actions.getByRole("button", { name: "Duplicar" })).toHaveCount(
      0
    );
    expect(await countTemperaturePixels(page, doc)).toBeGreaterThan(100);

    // Solo hay uno: abre el mismo, con lo escrito (uno nuevo saldría a 24).
    const again = await addWeather(page);
    const field = again.getByLabel("Temperatura");
    await expect(field).toHaveValue("30");

    // Con Soleado, −11 °C no tiene sentido: el sticker sale sin temperatura,
    // y una nota dice por qué.
    await field.fill("-11");
    await expect(again.getByRole("status")).toHaveText(
      "Con Soleado, la temperatura solo se ve desde −10 °C."
    );
    await again.getByRole("button", { name: "Cerrar" }).click();
    await expect(again).toBeHidden();
    await expect.poll(() => countTemperaturePixels(page, doc)).toBeLessThan(5);

    // Con el campo vacío, el sticker sale sin temperatura (ni la unidad), y
    // al salir del campo no vuelve el número de antes.
    const emptied = await addWeather(page);
    const emptiedField = emptied.getByLabel("Temperatura");
    await emptiedField.fill("");
    await emptiedField.press("Enter");
    await expect(emptiedField).toHaveValue("");
    await emptied.getByRole("button", { name: "Cerrar" }).click();
    await expect(emptied).toBeHidden();
    await expect.poll(() => countTemperaturePixels(page, doc)).toBeLessThan(5);
    await expect(
      (await addWeather(page)).getByLabel("Temperatura")
    ).toHaveValue("");
  });

  test("en el video exportado, el clima «Animado» sale en su sitio", async ({
    page,
    isMobile,
  }) => {
    // Componer y codificar los 450 fotogramas tarda más que un test normal.
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    const panel = await addWeather(page);
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect
      .poll(() => countPixels(page, doc, isSunnyOrange))
      .toBeGreaterThan(500);
    const sticker = await sunnyBox(page, doc);

    const { bytes } = await exportVideo(page, isMobile, { frameRate: 30 });
    const { width, height } = await readVideo(page, bytes, {
      times: [0],
      points: [],
    });
    /** Un punto de la pantalla, en píxeles del video. */
    const inVideo = (x: number, y: number) => ({
      x: Math.round(((x - doc.x) / doc.width) * width),
      y: Math.round(((y - doc.y) / doc.height) * height),
    });
    const exported = await readVideo(page, bytes, {
      times: [1, 8],
      points: [
        // Abajo a la derecha del sticker, lejos del sol y de la temperatura:
        // el naranja del fondo de «Soleado».
        inVideo(
          sticker.x + sticker.width * 0.85,
          sticker.y + sticker.height * 0.85
        ),
        // Fuera del sticker, en una esquina del documento: el lienzo blanco.
        { x: 10, y: 10 },
      ],
    });
    // Sin audio ni notificaciones, una animación dura 15 s.
    expect(exported.duration).toBeCloseTo(15, 0);
    for (const [inside, outside] of exported.colors) {
      expect(isSunnyOrange(inside)).toBe(true);
      expect(isWhite(outside)).toBe(true);
    }
  });
});
