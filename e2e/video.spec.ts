import { expect, test, type Page } from "@playwright/test";
import {
  PHOTO,
  VIDEO,
  chooseBrush,
  drag,
  expectColorAt,
  expectDocumentVisible,
  exportVideo,
  fakeShareSheet,
  isBlue,
  isDark,
  isRed,
  isWhite,
  meterWebAudio,
  openMenuItem,
  openPhoto,
  openSection,
  openVideo,
  pinch,
  pointIn,
  readVideo,
  scratchFileNames,
  tapAt,
  videoRect,
  webAudioLevel,
  type Rect,
  type Rgba,
} from "./helpers";
import { SITE_NAME } from "../src/lib/site";

/** La tira del video, abajo en la sección Reproductor. */
const videoTrimmer = (page: Page) =>
  page.getByRole("group", { name: "Reproducción del video" });

/** El ▶ del centro del lienzo: atiende al teclado; el dedo toca el lienzo. */
const playButton = (page: Page) =>
  page.getByRole("button", { name: "Reproducir el video" });
const pauseButton = (page: Page) =>
  page.getByRole("button", { name: "Pausar el video" });

/**
 * Imita el `<video>` de un iPhone: el volumen que se le pone vuelve a 1 en otra
 * tarea, y no cambia lo que suena.
 */
const imitateIPhoneVolume = (page: Page) =>
  page.addInitScript(() => {
    const volumes = new WeakMap<HTMLMediaElement, number>();
    Object.defineProperty(HTMLMediaElement.prototype, "volume", {
      configurable: true,
      get(this: HTMLMediaElement) {
        return volumes.get(this) ?? 1;
      },
      set(this: HTMLMediaElement, volume: number) {
        volumes.set(this, volume);
        setTimeout(() => volumes.delete(this));
      },
    });
  });

/** La línea de lo que se ve. */
const timeSlider = (page: Page) =>
  page.getByRole("slider", { name: "Momento del video" });

/** Por dónde va el video, en segundos. */
const currentTime = async (page: Page) =>
  Number(await timeSlider(page).getAttribute("aria-valuenow"));

/** La barra del video: mide lo que su trozo y se desliza debajo de la línea. */
async function videoBar(page: Page) {
  const box = await page.locator('[data-strip="video"]').boundingBox();
  if (!box) throw new Error("No se ve la barra del video");
  return box;
}

/** El punto de la barra de una proporción (0–1) del trozo, y a esa altura (px). */
async function stripPoint(page: Page, fraction: number, y = 24) {
  const box = await videoBar(page);
  return { x: box.x + box.width * fraction, y: box.y + y };
}

/** Dónde está la línea, que no se mueve del centro. */
async function lineX(page: Page) {
  const box = await timeSlider(page).boundingBox();
  if (!box) throw new Error("No se ve la línea");
  return box.x + box.width / 2;
}

/**
 * Desliza las barras hasta dejar debajo de la línea una proporción (0–1) del
 * video. Al llegar a la sección, los toques se pierden mientras dura su
 * transición: se repite hasta que el video salta.
 */
async function seekTo(page: Page, fraction: number) {
  await expect(async () => {
    const { x, y } = await stripPoint(page, fraction);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(await lineX(page), y, { steps: 3 });
    // Quieto un momento: lanzadas, las barras seguirían.
    await page.waitForTimeout(100);
    await page.mouse.up();
    const distance = (await currentTime(page)) - fraction * VIDEO.duration;
    expect(Math.abs(distance)).toBeLessThan(0.1);
  }).toPass({ timeout: 5000 });
}

/** Toca la barra del video, que sale seleccionada: se ven sus asas. */
async function selectVideoStrip(page: Page, isMobile: boolean) {
  await expect(async () => {
    await tapAt(page, await stripPoint(page, 0.4), isMobile);
    await expect(
      page.getByRole("slider", { name: "Inicio del video" })
    ).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
}

// Un color mezclado con blanco: el desenfoque del borde de la franja.
const isReddish = ({ r, g, b }: Rgba) => r - g > 30 && r - b > 30;
const isBluish = ({ r, g, b }: Rgba) => b - r > 30 && b - g > 30;
const isUntinted = (color: Rgba) => !isReddish(color) && !isBluish(color);
/** Una miniatura de lo recortado: en gris, pero más clara que el fondo. */
const isDimmedGray = (color: Rgba) =>
  isUntinted(color) && color.r > 26 && color.r < 140;

test.describe("Video", () => {
  test("se pausa al enfocar otra ventana y sigue donde estaba al volver", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "en un móvil solo cuenta que la página no se vea");
    await openVideo(page);
    await playButton(page).press("Enter");
    await expect.poll(() => currentTime(page)).toBeGreaterThan(0.1);

    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await expect(playButton(page)).toBeVisible();
    const pausedAt = await currentTime(page);
    expect(pausedAt).toBeLessThan(VIDEO.duration - 0.1);

    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => currentTime(page)).toBeGreaterThan(pausedAt);
  });

  test("abre un video con el botón y muestra su primer fotograma", async ({
    page,
  }) => {
    await openVideo(page);
    const video = await videoRect(page);
    // Negro a la izquierda, blanco a la derecha y, arriba, la franja roja del
    // primer segundo: el video está en pausa en su primer fotograma.
    await expectColorAt(page, pointIn(video, 0.25, 0.6), isDark);
    await expectColorAt(page, pointIn(video, 0.75, 0.6), isWhite);
    await expectColorAt(page, pointIn(video, 0.75, 1 / 12), isRed);
    await expectColorAt(page, pointIn(video, 0.75, 0.25), isWhite);
  });

  test("en Reproductor se ve entero, encima de sus botones, y en Dibujar usa toda la pantalla", async ({
    page,
  }) => {
    await openVideo(page);
    const video = await videoRect(page);
    const volume = await page
      .getByRole("button", { name: /^Volumen/ })
      .boundingBox();
    if (!volume) throw new Error("No se ve el botón del volumen");
    expect(video.y + video.height).toBeLessThan(volume.y);

    await openSection(page, "Dibujar");
    const center = video.y + video.height / 2;
    await expect
      .poll(async () => {
        const { y, height } = await videoRect(page);
        return y + height / 2;
      })
      .toBeGreaterThan(center + 20);
  });

  test("se dibuja encima del video y se puede deshacer", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    await openSection(page, "Dibujar");
    const video = await videoRect(page);
    const onWhite = pointIn(video, 0.75, 0.6);
    await drag(
      page,
      [pointIn(video, 0.6, 0.6), pointIn(video, 0.9, 0.6)],
      isMobile
    );
    // El ratón fuera del lienzo: su círculo de tamaño no entra en la lectura.
    if (!isMobile) await page.mouse.move(2, 2);
    await expectColorAt(page, onWhite, isDark);
    // El trazo no tapa el resto del video.
    await expectColorAt(page, pointIn(video, 0.75, 1 / 12), isRed);

    await page.getByRole("button", { name: "Deshacer" }).click();
    await expectColorAt(page, onWhite, isWhite);
  });

  test("con solo el video abierto ya pide confirmación antes de descartarlo", async ({
    page,
  }) => {
    await openVideo(page);
    await openMenuItem(page, "Volver al inicio");
    await expect(
      page.getByRole("button", { name: "Seguir editando" })
    ).toBeVisible();

    await page
      .getByRole("button", { name: /^Publicación de Instagram,/ })
      .click();
    const confirm = page.getByRole("alertdialog", {
      name: "Tienes un dibujo pendiente",
    });
    await confirm.getByRole("button", { name: "Descartar y abrir" }).click();
    await expectDocumentVisible(page);
    // Un lienzo en blanco no tiene nada que reproducir.
    await expect(videoTrimmer(page)).toHaveCount(0);
  });

  test("avisa si el archivo no es un video que se pueda abrir", async ({
    page,
  }) => {
    await page.goto("/");
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Agregar video" }).click();
    // Una imagen no se puede reproducir como video.
    await (await chooser).setFiles(PHOTO.path);
    await expect(
      page.getByText("No se pudo abrir el video", { exact: true })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: SITE_NAME })).toBeVisible();
  });
});

test.describe("Reproducción del video", () => {
  test("reproduce el video: el lienzo sigue sus fotogramas hasta el final", async ({
    page,
  }) => {
    await openVideo(page);
    const video = await videoRect(page);
    const strip = pointIn(video, 0.75, 1 / 12);
    await expect(videoTrimmer(page)).toContainText("0:00 / 0:02");
    await expectColorAt(page, strip, isRed);
    const line = await lineX(page);
    expect((await videoBar(page)).x).toBeCloseTo(line, 0);

    await playButton(page).press("Enter");
    // La franja pasa a azul en el segundo 1: el lienzo se repinta solo.
    await expectColorAt(page, strip, isBlue);
    // Al terminar se queda en el último fotograma y se puede volver a ver.
    await expect(playButton(page)).toBeVisible();
    expect(await currentTime(page)).toBeCloseTo(VIDEO.duration, 1);
    await expectColorAt(page, strip, isBlue);
    // La barra avanzó debajo de la línea hasta su final.
    const bar = await videoBar(page);
    expect(Math.abs(bar.x + bar.width - line)).toBeLessThan(bar.width * 0.05);
    await expect(videoTrimmer(page)).toContainText("/ 0:02");
  });

  test("pausa con el botón y con la tecla K", async ({ page, isMobile }) => {
    await openVideo(page);
    await playButton(page).press("Enter");
    await pauseButton(page).press("Enter");
    await expect(playButton(page)).toBeVisible();
    // Se quedó a medias, no al final.
    const pausedAt = await currentTime(page);
    expect(pausedAt).toBeLessThan(VIDEO.duration - 0.1);

    test.skip(isMobile, "Los atajos de teclado son de escritorio");
    await page.keyboard.press("k");
    // Está en marcha: el tiempo avanza (y la barra de tiempo con él).
    await expect.poll(() => currentTime(page)).toBeGreaterThan(pausedAt);
    await page.keyboard.press("k");
    await expect(playButton(page)).toBeVisible();
    expect(await currentTime(page)).toBeLessThan(VIDEO.duration - 0.1);
  });

  test("tocar el lienzo reproduce y pausa sin dibujar, y Dibujar lo pausa", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    const video = await videoRect(page);
    const bar = videoTrimmer(page);
    // Lejos del ▶ del centro, y también encima de él.
    const onWhite = pointIn(video, 0.75, 0.8);
    const onPlayIcon = pointIn(video, 0.5, 0.5);

    await tapAt(page, onPlayIcon, isMobile);
    await expect(pauseButton(page)).toBeVisible();
    await tapAt(page, onWhite, isMobile);
    await expect(playButton(page)).toBeVisible();
    // Arrastrar no es un toque: sigue en pausa.
    await drag(page, [onWhite, pointIn(video, 0.9, 0.8)], isMobile);
    await expect(playButton(page)).toBeVisible();

    const pausedAt = await currentTime(page);
    await tapAt(page, onWhite, isMobile);
    await openSection(page, "Dibujar");
    await expect(bar).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Deshacer" })).toBeDisabled();
    await openSection(page, "Reproductor");
    await expect(playButton(page)).toBeVisible();
    const leftAt = await currentTime(page);
    expect(leftAt).toBeGreaterThanOrEqual(pausedAt);
    expect(leftAt).toBeLessThan(VIDEO.duration - 0.1);
  });

  test("deslizar las barras lleva el video a otro momento", async ({
    page,
  }) => {
    await openVideo(page);
    const video = await videoRect(page);
    const strip = pointIn(video, 0.75, 1 / 12);

    // Con el dedo o el ratón: a 3/4 ya es el segundo azul; a 1/4, el rojo.
    await seekTo(page, 0.75);
    await expectColorAt(page, strip, isBlue);
    await seekTo(page, 0.25);
    await expectColorAt(page, strip, isRed);

    // Con el teclado: Fin e Inicio.
    await timeSlider(page).focus();
    await page.keyboard.press("End");
    await expectColorAt(page, strip, isBlue);
    await page.keyboard.press("Home");
    await expectColorAt(page, strip, isRed);
    expect(await currentTime(page)).toBe(0);
  });

  test("con el móvil girado, el video ocupa también la fila de los botones", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "Solo en un móvil");
    await openVideo(page);
    await page.setViewportSize({ width: 844, height: 390 });
    const volume = page.getByRole("button", { name: /^Volumen/ });
    await expect
      .poll(async () => {
        const video = await videoRect(page);
        const button = (await volume.boundingBox()) as Rect;
        return video.y + video.height - (button.y + button.height);
      })
      .toBeGreaterThan(0);
    // Sin tapar los botones ni el video con el ▶.
    const video = await videoRect(page);
    const button = (await volume.boundingBox()) as Rect;
    expect(video.x).toBeGreaterThan(button.x + button.width);
    const play = (await page
      .getByRole("button", { name: "Reproducir el video" })
      .boundingBox()) as Rect;
    expect(play.height).toBeLessThan(video.height / 2);
    expect(play.y + play.height / 2).toBeCloseTo(
      video.y + video.height / 2,
      -1
    );
  });

  test("pellizcar las barras, o Ctrl + rueda, las acerca sin mover el video", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    await seekTo(page, 0.5);
    const time = await currentTime(page);
    const before = await videoBar(page);
    const center = { x: await lineX(page), y: before.y + before.height / 2 };
    if (isMobile) {
      await pinch(page, center, 60, 180);
    } else {
      await page.mouse.move(center.x, center.y);
      await page.keyboard.down("Control");
      await page.mouse.wheel(0, -500);
      await page.keyboard.up("Control");
    }
    await expect
      .poll(async () => (await videoBar(page)).width)
      .toBeGreaterThan(before.width * 1.3);
    // A la mitad del video, la barra crece igual hacia los dos lados.
    const after = await videoBar(page);
    expect(after.x + after.width / 2).toBeCloseTo(center.x, -1);
    expect(await currentTime(page)).toBe(time);
    await expect(
      page.getByRole("slider", { name: "Inicio del video" })
    ).toHaveCount(0);
    // La página no se amplía.
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  });

  test("tocar la barra la selecciona, y tocarla otra vez, fuera o Escape la suelta, sin mover el video", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    await seekTo(page, 0.75);
    const pausedAt = await currentTime(page);
    const handle = page.getByRole("slider", { name: "Inicio del video" });
    const video = await videoRect(page);
    await expect(handle).toHaveCount(0);

    await selectVideoStrip(page, isMobile);
    // Seleccionar no cambia el alto de las barras: el video no se mueve.
    expect(await videoRect(page)).toEqual(video);
    await tapAt(page, await stripPoint(page, 0.4), isMobile);
    await expect(handle).toHaveCount(0);

    await selectVideoStrip(page, isMobile);
    const times = videoTrimmer(page).getByText("/ 0:02");
    await tapAt(
      page,
      pointIn((await times.boundingBox())!, 0.5, 0.5),
      isMobile
    );
    await expect(handle).toHaveCount(0);

    await selectVideoStrip(page, isMobile);
    await page.keyboard.press("Escape");
    await expect(handle).toHaveCount(0);

    expect(await currentTime(page)).toBe(pausedAt);
    await expect(playButton(page)).toBeVisible();
  });

  test("el volumen se baja con su slider, y las barras ocultas se llevan la reproducción", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    const volumeButton = page.getByRole("button", { name: /^Volumen: / });
    const slider = page.getByRole("slider", { name: "Volumen" });
    await expect(slider).toBeHidden();
    await volumeButton.click();
    await slider.press("Home");
    await expect(volumeButton).toHaveAccessibleName("Volumen: 0 %");

    // Tocar el lienzo lo cierra, sin reproducir.
    const video = await videoRect(page);
    await tapAt(page, pointIn(video, 0.75, 0.6), isMobile);
    await expect(slider).toBeHidden();
    await expect(playButton(page)).toBeVisible();
    await page.getByRole("button", { name: "Deshacer" }).click();
    await expect(volumeButton).toHaveAccessibleName("Volumen: 100 %");

    await page.getByRole("button", { name: "Ocultar las barras" }).click();
    await expect(videoTrimmer(page)).toBeHidden();
    await expect(volumeButton).toBeHidden();
    await page.getByRole("button", { name: "Mostrar las barras" }).click();
    await expect(videoTrimmer(page)).toBeVisible();
    await expect(volumeButton).toBeVisible();
  });

  test("en un iPhone, el volumen se oye bajar mientras se arrastra", async ({
    page,
  }) => {
    await imitateIPhoneVolume(page);
    await meterWebAudio(page);
    await openVideo(page);
    await page.getByRole("button", { name: /^Volumen: / }).click();
    const slider = page.getByRole("slider", { name: "Volumen" });
    // Espera a que el slider termine de abrirse, que lo mueve.
    await slider.hover();
    const thumb = await slider.boundingBox();
    if (!thumb) throw new Error("No se ve el slider del volumen");

    /** Lo que suena, descontado lo que dice el slider. */
    const toneLevel = async () => {
      // El video de prueba dura 2 s: si se acabó, empieza otra vez.
      if (await playButton(page).isVisible()) await page.keyboard.press("k");
      const volume = Number(await slider.getAttribute("aria-valuenow")) / 100;
      return (await webAudioLevel(page)) / volume;
    };

    await page.mouse.down();
    for (const pixels of [30, 65]) {
      await page.mouse.move(thumb.x - pixels, thumb.y + thumb.height / 2, {
        steps: 4,
      });
      await expect.poll(toneLevel).toBeCloseTo(VIDEO.toneLevel, 2);
    }
    await page.mouse.up();
  });

  test("el video y el dibujo tienen cada uno su deshacer", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    // Solo se ven los de la sección: en Reproductor, los del video.
    const undo = page.getByRole("button", { name: "Deshacer" });
    const redo = page.getByRole("button", { name: "Rehacer" });
    const start = page.getByRole("slider", { name: "Inicio del video" });
    const length = (text: string) =>
      videoTrimmer(page).getByText(text, { exact: true });
    const trimmed = length("1,5 s");
    await page
      .getByRole("button", { name: "Recortar el video" })
      .press("Enter");
    await start.press("End");
    await start.press("Home");
    for (let i = 0; i < 5; i++) await start.press("ArrowRight");
    await expect(trimmed).toBeVisible();

    const onWhiteInPlayer = pointIn(await videoRect(page), 0.75, 0.6);
    await openSection(page, "Dibujar");
    await expect(undo).toBeDisabled();
    const video = await videoRect(page);
    const onWhite = pointIn(video, 0.75, 0.6);
    await drag(
      page,
      [pointIn(video, 0.6, 0.6), pointIn(video, 0.9, 0.6)],
      isMobile
    );
    if (!isMobile) await page.mouse.move(2, 2);
    await expectColorAt(page, onWhite, isDark);

    // Deshacer el recorte deja el trazo; rehacerlo, también.
    await openSection(page, "Reproductor");
    await expect(trimmed).toBeVisible();
    while (await undo.isEnabled()) await undo.press("Enter");
    await expect(length("2 s")).toBeVisible();
    await expectColorAt(page, onWhiteInPlayer, isDark);
    while (await redo.isEnabled()) await redo.press("Enter");
    await expect(trimmed).toBeVisible();

    // Y deshacer el trazo deja el recorte.
    await openSection(page, "Dibujar");
    await undo.press("Enter");
    await expectColorAt(page, onWhite, isWhite);
    await openSection(page, "Reproductor");
    await expect(trimmed).toBeVisible();
  });

  test("el desenfoque sigue al video, y empezar a desenfocar lo pausa", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    // Un punto justo debajo del borde entre la franja de color y el blanco
    // (a 1,4 px del video): nítido, es blanco.
    const belowEdgeOf = (video: Rect) => pointIn(video, 0.75, 1 / 6 + 0.006);
    const belowEdge = belowEdgeOf(await videoRect(page));
    await openSection(page, "Dibujar");
    const video = await videoRect(page);
    await chooseBrush(page, "Desenfoque");
    await expectColorAt(page, belowEdgeOf(video), isUntinted);

    // Un trazo de desenfoque por ese borde. En Dibujar, el video solo se pone
    // en marcha con el teclado.
    if (!isMobile) await page.keyboard.press("k");
    await drag(
      page,
      [pointIn(video, 0.6, 1 / 6), pointIn(video, 0.9, 1 / 6)],
      isMobile
    );
    if (!isMobile) await page.mouse.move(2, 2);
    // Sigue donde el trazo lo paró, aunque pase el tiempo que le quedaba.
    await page.waitForTimeout(VIDEO.duration * 1000);
    await openSection(page, "Reproductor");
    await expect(playButton(page)).toBeVisible();
    expect(await currentTime(page)).toBeLessThan(VIDEO.duration - 0.1);

    // Desenfocado, ese blanco se mezcla con el color de la franja del
    // momento: rojo en el primer segundo y azul en el segundo.
    await seekTo(page, 0.25);
    await expectColorAt(page, belowEdge, isReddish);
    await seekTo(page, 0.75);
    await expectColorAt(page, belowEdge, isBluish);
  });

  test("no se cae si currentTime avanza entre dos lecturas (como en el móvil)", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // En muchos móviles, con el video en marcha, cada lectura de
    // `currentTime` da un tiempo un poco mayor. Leerlo en `getSnapshot`
    // hacía que React repintara sin fin y la app se cayera al reproducir.
    await page.addInitScript(() => {
      const native = Object.getOwnPropertyDescriptor(
        HTMLMediaElement.prototype,
        "currentTime"
      )!;
      Object.defineProperty(HTMLMediaElement.prototype, "currentTime", {
        configurable: true,
        get(this: HTMLMediaElement) {
          const time = native.get!.call(this) as number;
          return this.paused ? time : time + (performance.now() % 1) / 1000;
        },
        set(this: HTMLMediaElement, value: number) {
          native.set!.call(this, value);
        },
      });
    });
    await openVideo(page);
    await playButton(page).press("Enter");
    await expect(pauseButton(page)).toBeVisible();
    await expect.poll(() => currentTime(page)).toBeGreaterThan(0.5);
    expect(errors).toEqual([]);
  });

  test("una foto no tiene sección Reproductor", async ({ page }) => {
    await openPhoto(page);
    await expect(page.getByRole("radio", { name: "Dibujar" })).toBeChecked();
    await expect(page.getByRole("radio", { name: "Reproductor" })).toHaveCount(
      0
    );
    await expect(videoTrimmer(page)).toHaveCount(0);
  });
});

test.describe("Exportar el video", () => {
  // Puntos del video exportado (320 × 240, el tamaño del de prueba).
  const STROKE = { x: 240, y: 144 }; // sobre la mitad blanca, bajo el trazo
  const STRIP = { x: 240, y: 12 }; // la franja de arriba
  const LEFT = { x: 60, y: 200 }; // la mitad negra
  const RIGHT = { x: 240, y: 210 }; // la mitad blanca, lejos del trazo

  /** Abre el video de prueba y dibuja un trazo negro sobre su mitad blanca. */
  async function openAndDraw(page: Page, isMobile: boolean) {
    await openVideo(page);
    await openSection(page, "Dibujar");
    const video = await videoRect(page);
    await drag(
      page,
      [pointIn(video, 0.6, 0.6), pointIn(video, 0.9, 0.6)],
      isMobile
    );
    if (!isMobile) await page.mouse.move(2, 2);
    await expectColorAt(page, pointIn(video, 0.75, 0.6), isDark);
  }

  test("sale un MP4 con el dibujo en todos sus fotogramas, su duración y su sonido", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openAndDraw(page, isMobile);

    await openMenuItem(page, "Exportar");
    const dialog = page.getByRole("dialog", { name: "Exportar video" });
    // El video de prueba va a 30 fps: no hay nada que elegir.
    await expect(dialog).toContainText(
      "Se guarda en MP4 a 320 × 240 px y 30 fps, con su sonido."
    );
    await expect(dialog.getByRole("radio")).toHaveCount(0);
    await expect(
      dialog.getByRole("textbox", { name: "Nombre del archivo" })
    ).toHaveValue("video-editado");
    await page.keyboard.press("Escape");

    const { name, bytes } = await exportVideo(page, isMobile);
    expect(name).toBe("video-editado.mp4");
    // Antes de leer el video: el aviso dura 4 s y, con varios tests a la vez,
    // leerlo puede tardar más.
    if (!isMobile) {
      await expect(
        page.getByText("Video descargado: video-editado.mp4", { exact: true })
      ).toBeVisible();
    }
    const exported = await readVideo(page, bytes, {
      times: [0.5, 1.5],
      points: [STROKE, STRIP, LEFT, RIGHT],
    });
    expect(exported.width).toBe(VIDEO.width);
    expect(exported.height).toBe(VIDEO.height);
    expect(exported.duration).toBeCloseTo(VIDEO.duration, 1);
    expect(exported.soundSeconds).toBeGreaterThan(VIDEO.duration - 0.2);
    // Se escribió en el disco, no en memoria: el archivo sigue ahí hasta la
    // próxima exportación (la descarga aún podría estar leyéndolo).
    expect(await scratchFileNames(page)).toEqual([
      expect.stringMatching(/\.mp4$/),
    ]);

    const [early, late] = exported.colors;
    // El trazo está en los dos momentos; el video sigue moviéndose debajo.
    expect(isDark(early[0])).toBe(true);
    expect(isDark(late[0])).toBe(true);
    expect(isRed(early[1])).toBe(true);
    expect(isBlue(late[1])).toBe(true);
    expect(isDark(early[2])).toBe(true);
    expect(isWhite(early[3])).toBe(true);

    // Al volver a abrir la app, ya nadie lo usa: se borra del disco.
    await page.reload();
    await expect.poll(() => scratchFileNames(page)).toEqual([]);
  });

  test("recortado con las asas, se reproduce y se exporta solo ese trozo", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) await fakeShareSheet(page);
    await openVideo(page);
    // Las miniaturas: rojas al principio y azules al final. La franja de color
    // está en su mitad derecha.
    await expectColorAt(page, await stripPoint(page, 0.17, 5), isRed);
    await seekTo(page, 0.75);
    await expectColorAt(page, await stripPoint(page, 0.92, 5), isBlue);

    // De 0,5 a 1,5 s.
    const { width } = await videoBar(page);
    const trim = async (name: string, fraction: number) => {
      const handle = page.getByRole("slider", { name });
      const box = (await handle.boundingBox())!;
      const from = pointIn(box, 0.5, 0.5);
      await drag(
        page,
        [from, { ...from, x: from.x + width * fraction }],
        isMobile
      );
      // Al soltar, el borde va a la línea: el video se queda en él.
      const edge = Number(await handle.getAttribute("aria-valuenow"));
      await expect.poll(() => currentTime(page)).toBe(edge);
    };
    await selectVideoStrip(page, isMobile);
    await trim("Inicio del video", 0.25);
    expect(await currentTime(page)).toBeCloseTo(0.5, 1);
    // Lo recortado sigue a la vista, en gris, al otro lado del asa.
    const bar = await videoBar(page);
    await expectColorAt(page, { x: bar.x - 30, y: bar.y + 5 }, isDimmedGray);
    await trim("Final del video", -0.25);
    expect(await currentTime(page)).toBeCloseTo(1.5, 1);
    const length = (text: string) =>
      videoTrimmer(page).getByText(text, { exact: true });
    await expect(length("1 s")).toBeVisible();

    await playButton(page).press("Enter");
    await expect(pauseButton(page)).toBeVisible();
    await expect(playButton(page)).toBeVisible();
    expect(await currentTime(page)).toBeCloseTo(1.5, 1);

    const { bytes } = await exportVideo(page, isMobile);
    const exported = await readVideo(page, bytes, {
      times: [0.25, 0.75],
      points: [STRIP],
    });
    expect(exported.duration).toBeCloseTo(1, 1);
    expect(exported.soundSeconds).toBeGreaterThan(0.8);
    expect(isRed(exported.colors[0][0])).toBe(true);
    expect(isBlue(exported.colors[1][0])).toBe(true);

    // Cada asa es un paso del historial del video.
    const undo = page.getByRole("button", { name: "Deshacer" });
    await undo.click();
    await undo.click();
    await expect(length("2 s")).toBeVisible();
    await expect(undo).toBeDisabled();
  });

  test("en el móvil, si exportar tardó, el video se comparte con un toque más", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "La hoja de compartir es del móvil");
    await fakeShareSheet(page);
    // Como si la exportación hubiera durado más que el último toque.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "userActivation", {
        configurable: true,
        get: () => ({ isActive: false, hasBeenActive: true }),
      });
    });
    await openAndDraw(page, isMobile);

    await openMenuItem(page, "Exportar");
    const dialog = page.getByRole("dialog", { name: "Exportar video" });
    await dialog.getByRole("button", { name: "Exportar" }).click();
    await expect(dialog.getByText("El video está listo.")).toBeVisible();
    expect(await page.evaluate(() => Boolean(window.__shared))).toBe(false);

    await dialog.getByRole("button", { name: "Compartir o guardar" }).click();
    const shared = await page.waitForFunction(() => window.__shared);
    expect(await shared.jsonValue()).toMatchObject({
      name: "video-editado.mp4",
      type: "video/mp4",
    });
    await expect(dialog).toBeHidden();
  });
});
