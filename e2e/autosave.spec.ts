import { expect, test, type Page } from "@playwright/test";
import { SITE_NAME } from "../src/lib/site";
import {
  chooseBrush,
  documentRect,
  drag,
  expectBothColorsAt,
  expectColorAt,
  expectDocumentVisible,
  GIF_PATH,
  insertFile,
  isBlue,
  isDark,
  isRed,
  isWhite,
  openBlankCanvas,
  openMenuItem,
  openPhoto,
  openVideo,
  photoRect,
  pointIn,
  screenPixels,
  tapAt,
  videoRect,
  type Pixels,
  type Rect,
} from "./helpers";

/** Un sticker de Telegram de prueba: rojo y azul, como el GIF. */
const STICKER_PATH = "e2e/fixtures/sticker.tgs";

/** El dibujo guardado en el navegador (null si no hay ninguno). */
const readSavedDrawing = (page: Page) =>
  page.evaluate(async () => {
    // Abrir una base de datos que no existe la crearía, vacía.
    const databases = await indexedDB.databases();
    if (!databases.some(({ name }) => name === "lienzi")) return null;
    const result = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const database = await result(indexedDB.open("lienzi"));
    const records = database.transaction("dibujos").objectStore("dibujos");
    const keys = (await result(records.getAllKeys())) as [string, string][];
    const drawingKey = keys.find(([, kind]) => kind === "drawing");
    if (!drawingKey) return null;
    const drawing = await result(records.get(drawingKey));
    const entries = await Promise.all(
      (drawing.current.log as number[]).map((number) =>
        result(records.get([drawingKey[0], "entry", number]))
      )
    );
    database.close();
    return {
      /** Cada entrada, por su tipo; de un texto, lo que dice. */
      contents: entries.map(({ whatTask, text }) => text ?? whatTask),
      videoSeconds: drawing.videoSeconds as number,
    };
  });

const savedContents = async (page: Page) =>
  (await readSavedDrawing(page))?.contents ?? [];

/** Cuántos píxeles se ven distintos entre dos capturas del mismo sitio. */
const countDifferences = (before: Pixels, after: Pixels) => {
  let count = 0;
  for (let y = 0; y < before.height; y++) {
    for (let x = 0; x < before.width; x++) {
      const a = before.at(x, y);
      const b = after.at(x, y);
      const difference =
        Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
      if (difference > 12) count++;
    }
  }
  return count;
};

test.describe("Guardado automático", () => {
  test("al recargar, «Seguir editando» abre la foto con sus trazos, sus textos y su historial", async ({
    page,
    isMobile,
  }) => {
    await openPhoto(page);
    const photo = await photoRect(page);
    await drag(
      page,
      [pointIn(photo, 0.6, 0.25), pointIn(photo, 0.9, 0.25)],
      isMobile
    );
    await page.getByRole("radio", { name: "Texto" }).click();
    const editor = page.getByRole("textbox", { name: "Texto" });
    await expect(editor).toBeFocused();
    // Hasta que llega la barra de Texto, un toque fuera del editor se pierde.
    await expect(
      page.getByRole("toolbar", { name: "Herramientas de texto" })
    ).toBeVisible();
    await page.keyboard.type("Hola");
    // Arriba: abajo, la barra de herramientas flota sobre la foto.
    await tapAt(page, pointIn(photo, 0.2, 0.15), isMobile);
    await expect(editor).toBeHidden();
    await expect.poll(() => savedContents(page)).toEqual(["stroke", "Hola"]);

    // Por dentro del borde de la foto, que puede quedar entre dos píxeles.
    const corner = pointIn(photo, 0.05, 0.1);
    const area: Rect = {
      ...corner,
      width: Math.floor(photo.width * 0.9),
      height: Math.floor(photo.height * 0.7),
    };
    const before = await screenPixels(page, area);
    await page.reload();

    await page.getByRole("button", { name: "Seguir editando" }).click();
    // El texto sigue seleccionado.
    await expect(
      page.getByRole("toolbar", { name: "Acciones del elemento" })
    ).toBeVisible();
    await expect
      .poll(async () =>
        countDifferences(before, await screenPixels(page, area))
      )
      .toBe(0);

    // El historial sigue: se deshace hasta la foto sola y se rehace.
    const undo = page.getByRole("button", { name: "Deshacer" });
    const redo = page.getByRole("button", { name: "Rehacer" });
    while (await undo.isEnabled()) await undo.click();
    await expect.poll(() => savedContents(page)).toEqual([]);
    while (await redo.isEnabled()) await redo.click();
    await expect.poll(() => savedContents(page)).toEqual(["stroke", "Hola"]);
  });

  test("un lienzo borrado con «Borrar el dibujo» se recupera con Deshacer, también después de recargar", async ({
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
    await expect.poll(() => savedContents(page)).toEqual(["stroke"]);

    await openMenuItem(page, "Borrar el dibujo");
    await page
      .getByRole("alertdialog", { name: "¿Borrar el dibujo?" })
      .getByRole("button", { name: "Borrar" })
      .click();
    await expectColorAt(page, middle, isWhite);
    await expect.poll(() => savedContents(page)).toEqual([]);
    await page.reload();

    await page.getByRole("button", { name: "Seguir editando" }).click();
    await expectColorAt(page, middle, isWhite);
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expectColorAt(page, middle, isDark);
  });

  test("al recargar, los pinceles con papel se ven igual, y el GIF y el sticker siguen animados", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    await chooseBrush(page, "Grafito", "Realistas");
    await drag(
      page,
      [pointIn(doc, 0.2, 0.15), pointIn(doc, 0.8, 0.15)],
      isMobile
    );
    await chooseBrush(page, "Acuarela", "Realistas");
    await drag(
      page,
      [pointIn(doc, 0.2, 0.3), pointIn(doc, 0.8, 0.3)],
      isMobile
    );
    await insertFile(page, GIF_PATH);
    await insertFile(page, STICKER_PATH);
    await expect
      .poll(() => savedContents(page))
      .toEqual(["stroke", "stroke", "image", "image"]);

    // Los dos trazos, por encima de lo insertado, que está en el centro.
    const strokes: Rect = {
      ...pointIn(doc, 0.15, 0.08),
      width: Math.floor(doc.width * 0.7),
      height: Math.floor(doc.height * 0.28),
    };
    const center = pointIn(doc, 0.5, 0.5);
    await expectBothColorsAt(page, center);
    const before = await screenPixels(page, strokes);
    await page.reload();

    await page.getByRole("button", { name: "Seguir editando" }).click();
    await expect
      .poll(async () =>
        countDifferences(before, await screenPixels(page, strokes))
      )
      .toBe(0);
    // Arriba, el sticker; al deshacerlo se ve el GIF.
    await expectBothColorsAt(page, center);
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect
      .poll(() => savedContents(page))
      .toEqual(["stroke", "stroke", "image"]);
    await expectBothColorsAt(page, center);
  });

  test("al recargar, un video se abre en el momento en que estaba, con lo editado", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    const video = await videoRect(page);
    const strip = pointIn(video, 0.75, 1 / 12);
    await expectColorAt(page, strip, isRed);
    // Lo blanco, a la derecha: ahí se ve el trazo.
    const onWhite = pointIn(video, 0.75, 0.5);
    await drag(
      page,
      [pointIn(video, 0.6, 0.5), pointIn(video, 0.9, 0.5)],
      isMobile
    );
    await expectColorAt(page, onWhite, isDark);
    // Al final del video, la franja de arriba es azul.
    await page.getByRole("slider", { name: "Posición del video" }).press("End");
    await expectColorAt(page, strip, isBlue);
    await expect
      .poll(async () => (await readSavedDrawing(page))?.videoSeconds)
      .toBeGreaterThan(1);
    expect(await savedContents(page)).toEqual(["stroke"]);

    await page.reload();
    await page.getByRole("button", { name: "Seguir editando" }).click();
    await expectColorAt(page, strip, isBlue);
    await expectColorAt(page, onWhite, isDark);
  });

  test("sin espacio, el botón ⋮ lleva un aviso que se explica encima del menú; al liberar espacio y volver, se guarda", async ({
    page,
  }) => {
    await page.goto("/");
    const devtools = await page.context().newCDPSession(page);
    const { origin } = new URL(page.url());
    await devtools.send("Storage.overrideQuotaForOrigin", {
      origin,
      quotaSize: 1,
    });
    await openVideo(page);
    await expect(
      page.getByText(/^No hay espacio para guardar este video/)
    ).toBeVisible();
    const menuButton = page
      .getByRole("banner")
      .getByRole("button", { name: /^Más opciones/ });
    await expect(menuButton).toHaveAccessibleName(
      "Más opciones. No hay espacio suficiente"
    );

    await menuButton.click();
    const menu = page.getByRole("menu");
    await expect(menu).toHaveAccessibleDescription(
      /puede que no puedas exportar/
    );
    const notice = (await menu
      .locator(":scope > div")
      .first()
      .boundingBox()) as Rect;
    const options = (await menu
      .locator(":scope > div")
      .last()
      .boundingBox()) as Rect;
    expect(notice.width).toBeCloseTo(options.width, 0);
    expect(notice.y + notice.height).toBeLessThan(options.y);
    await page.keyboard.press("Escape");

    // Sin `quotaSize`, la cuota vuelve a ser la de siempre.
    await devtools.send("Storage.overrideQuotaForOrigin", { origin });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(menuButton).toHaveAccessibleName("Más opciones");
    expect(await readSavedDrawing(page)).not.toBeNull();
  });

  test("al recargar, el inicio muestra la miniatura del dibujo, y abrir otra cosa lo borra", async ({
    page,
    isMobile,
  }) => {
    await openPhoto(page);
    const photo = await photoRect(page);
    await drag(
      page,
      [pointIn(photo, 0.6, 0.25), pointIn(photo, 0.9, 0.25)],
      isMobile
    );
    await expect.poll(() => savedContents(page)).toEqual(["stroke"]);
    await openMenuItem(page, "Volver al inicio");

    const continueButton = page.getByRole("button", {
      name: "Seguir editando",
    });
    const thumbnail = continueButton.locator("img");
    /** Se ve la foto: negra a la izquierda y blanca a la derecha. */
    const expectPhotoInThumbnail = async () => {
      await expect(thumbnail).toBeVisible();
      const box = (await thumbnail.boundingBox()) as Rect;
      await expectColorAt(page, pointIn(box, 0.2, 0.7), isDark);
      await expectColorAt(page, pointIn(box, 0.8, 0.7), isWhite);
    };
    await expectPhotoInThumbnail();
    await page.reload();
    await expectPhotoInThumbnail();

    await page.getByRole("button", { name: /^Historia,/ }).click();
    await page
      .getByRole("alertdialog", { name: "Tienes un dibujo pendiente" })
      .getByRole("button", { name: "Descartar y abrir" })
      .click();
    await expectDocumentVisible(page);
    await expect.poll(() => savedContents(page)).toEqual([]);
    await page.reload();
    await expect(page.getByRole("heading", { name: SITE_NAME })).toBeVisible();
    await expect(continueButton).toHaveCount(0);
  });
});
