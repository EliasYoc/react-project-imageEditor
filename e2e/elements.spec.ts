import { expect, test } from "@playwright/test";
import {
  GIF_PATH,
  PHOTO,
  documentRect,
  drag,
  expectBothColorsAt,
  expectColorAt,
  exportImage,
  fakeShareSheet,
  fittedCenter,
  insertFile,
  isDark,
  isWhite,
  openBlankCanvas,
  pointIn,
  readPng,
  stageRect,
  tapAt,
  zoomToMax,
} from "./helpers";

test.describe("Elementos", () => {
  test("en Dibujar, arrastrar sobre una imagen no la selecciona; un clic sí, y pasa a Texto", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    await insertFile(page, PHOTO.path);
    const draw = page.getByRole("radio", { name: "Dibujar" });
    const text = page.getByRole("radio", { name: "Texto" });
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await draw.click();
    await expect(actions).toBeHidden();

    // La foto se inserta en el centro de la vista. Arrastrar sobre ella
    // dibuja (debajo de la foto, como todo el dibujo): sigue en Dibujar.
    const center = await fittedCenter(page);
    await drag(
      page,
      [
        { x: center.x - 30, y: center.y },
        { x: center.x + 30, y: center.y },
      ],
      isMobile
    );
    await expect(draw).toBeChecked();
    await expect(actions).toBeHidden();

    // Un clic sobre ella la selecciona, en modo Texto.
    await tapAt(page, center, isMobile);
    await expect(text).toBeChecked();
    await expect(actions).toBeVisible();
  });

  test("con el zoom al máximo, una imagen insertada no tapa toda la pantalla", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await zoomToMax(page);
    await insertFile(page, PHOTO.path);
    // La foto (negra a la izquierda, blanca a la derecha) sale en el centro
    // de la vista, a la mitad de lo que se ve como mucho: su mitad negra se
    // ve junto al centro, y cerca del borde izquierdo sigue el lienzo blanco.
    // Antes salía 16 veces más grande y el negro llegaba hasta el borde.
    const center = await fittedCenter(page);
    await expectColorAt(page, { x: center.x - 20, y: center.y }, isDark);
    const stage = await stageRect(page);
    await expectColorAt(
      page,
      { x: stage.x + stage.width * 0.1, y: center.y },
      isWhite
    );
  });

  test("«Insertar archivos» inserta varios a la vez en cascada, y un «Deshacer» los quita todos", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await insertFile(page, [PHOTO.path, GIF_PATH]);

    // La foto, en el centro de la vista (negra a la izquierda). El GIF va
    // encima, 24 px más abajo y a la derecha: su centro. Sin la cascada, en
    // ese punto se vería la mitad blanca de la foto (el GIF mide 64 px del
    // documento, menos de 48 en la pantalla).
    const center = await fittedCenter(page);
    const onPhoto = { x: center.x - 20, y: center.y };
    const onGif = { x: center.x + 24, y: center.y + 24 };
    await expectColorAt(page, onPhoto, isDark);
    await expectBothColorsAt(page, onGif);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expectColorAt(page, onPhoto, isWhite);
    await expectColorAt(page, onGif, isWhite);
  });

  test("«Enviar atrás» pone la imagen detrás de las demás y «Traer al frente» la devuelve", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    // Como en la cascada: el GIF queda encima de la mitad blanca de la foto,
    // y seleccionado.
    await insertFile(page, [PHOTO.path, GIF_PATH]);
    const center = await fittedCenter(page);
    const onGif = { x: center.x + 24, y: center.y + 24 };
    await expectBothColorsAt(page, onGif);
    const bringToFront = page.getByRole("button", { name: "Traer al frente" });
    const sendToBack = page.getByRole("button", { name: "Enviar atrás" });
    await expect(bringToFront).toBeHidden();

    await sendToBack.click();
    await expectColorAt(page, onGif, isWhite);
    await expect(sendToBack).toBeHidden();

    await bringToFront.click();
    await expectBothColorsAt(page, onGif);
    await expect(bringToFront).toBeHidden();
  });

  test("en Texto, quitar la selección pasa a Dibujar, y ese toque no dibuja", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    // Antes de la foto: `documentRect` mide lo blanco que pasa por el centro.
    const doc = await documentRect(page);
    // La foto queda seleccionada en modo Texto, en el centro (como mucho, la
    // mitad del documento): las esquinas quedan libres. Su mitad izquierda es
    // negra.
    await insertFile(page, PHOTO.path);
    const center = await fittedCenter(page);
    const onPhoto = { x: center.x - 20, y: center.y };
    const draw = page.getByRole("radio", { name: "Dibujar" });
    const text = page.getByRole("radio", { name: "Texto" });
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(text).toBeChecked();
    await expect(actions).toBeVisible();
    await expectColorAt(page, onPhoto, isDark);

    await tapAt(page, pointIn(doc, 0.1, 0.1), isMobile);
    await expect(draw).toBeChecked();
    await expect(actions).toBeHidden();
    await expect(
      page.getByRole("toolbar", { name: "Herramientas de dibujo" })
    ).toBeVisible();

    // Ese toque no añadió un trazo (con el dedo sería casi invisible): el
    // último paso del historial sigue siendo la foto, y Deshacer la quita.
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expectColorAt(page, onPhoto, isWhite);
  });

  test("«Voltear» pone en espejo la imagen seleccionada, también al exportarla", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await insertFile(page, PHOTO.path);

    // La foto de prueba es negra a la izquierda y blanca a la derecha, y se
    // inserta seleccionada en el centro de la vista.
    const center = await fittedCenter(page);
    const left = { x: center.x - 15, y: center.y };
    const right = { x: center.x + 15, y: center.y };
    await expectColorAt(page, left, isDark);
    await expectColorAt(page, right, isWhite);

    await page
      .getByRole("toolbar", { name: "Acciones del elemento" })
      .getByRole("button", { name: "Voltear" })
      .click();
    await expectColorAt(page, left, isWhite);
    await expectColorAt(page, right, isDark);

    // Exportada (1080 × 1080, con la foto en el centro) sale igual.
    const { bytes } = await exportImage(page, isMobile);
    const row = await readPng(page, bytes, {
      x: 520,
      y: 540,
      width: 41,
      height: 1,
    });
    expect(isWhite(row.at(0, 0))).toBe(true);
    expect(isDark(row.at(40, 0))).toBe(true);
  });
});
