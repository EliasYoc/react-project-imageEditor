import { expect, test, type Page } from "@playwright/test";
import {
  documentRect,
  drag,
  exportVideo,
  fakeShareSheet,
  isDark,
  isWhite,
  meterWebAudio,
  openBlankCanvas,
  openMenuItem,
  openVideo,
  pointIn,
  readVideo,
  screenPixels,
  tapAt,
  toneLevels,
  VIDEO,
  videoRect,
  webAudioLevel,
  type Rect,
  type Rgba,
} from "./helpers";

interface ToneWav {
  name: string;
  /** Lo que dura, en segundos. */
  seconds: number;
  /** El tramo fuerte (como el estribillo de una canción), en segundos. */
  loudFrom: number;
  loudTo: number;
  /** El tono; 440 Hz, el mismo que el del video de prueba, si no se dice. */
  hz?: number;
}

/**
 * Elige un audio con «Audio», del menú «Insertar»: un WAV mono de 16
 * bits con un tono flojo, fuerte de `loudFrom` a `loudTo`. Se genera en la
 * página y se pone en el selector con un DataTransfer (los e2e no tienen los
 * tipos de Node para pasarle un Buffer).
 */
async function addToneWav(page: Page, wav: ToneWav) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Audio", exact: true }).click();
  const input = (await chooser).element();
  await input.evaluate(
    (element, { name, seconds, loudFrom, loudTo, hz = 440 }) => {
      const rate = 8000;
      const count = rate * seconds;
      const view = new DataView(new ArrayBuffer(44 + count * 2));
      const writeText = (offset: number, text: string) => {
        for (let index = 0; index < text.length; index++) {
          view.setUint8(offset + index, text.charCodeAt(index));
        }
      };
      writeText(0, "RIFF");
      view.setUint32(4, 36 + count * 2, true);
      writeText(8, "WAVEfmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // mono
      view.setUint32(24, rate, true);
      view.setUint32(28, rate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeText(36, "data");
      view.setUint32(40, count * 2, true);
      for (let index = 0; index < count; index++) {
        const time = index / rate;
        const level = time >= loudFrom && time < loudTo ? 0.8 : 0.1;
        const sample = level * Math.sin(2 * Math.PI * hz * time);
        view.setInt16(44 + index * 2, Math.round(sample * 32767), true);
      }
      const transfer = new DataTransfer();
      transfer.items.add(new File([view.buffer], name, { type: "audio/wav" }));
      (element as HTMLInputElement).files = transfer.files;
      element.dispatchEvent(new Event("change", { bubbles: true }));
    },
    wav
  );
}

/**
 * El centro de lo oscuro dentro de `rect` (null si no hay nada oscuro): en un
 * lienzo en blanco, el disco del Vinilo o el Casete.
 */
async function darkCenter(page: Page, rect: Rect) {
  const pixels = await screenPixels(page, rect);
  let [sumX, sumY, count] = [0, 0, 0];
  for (let y = 0; y < pixels.height; y += 2) {
    for (let x = 0; x < pixels.width; x += 2) {
      if (!isDark(pixels.at(x, y))) continue;
      sumX += x;
      sumY += y;
      count++;
    }
  }
  return count < 200
    ? null
    : { x: rect.x + sumX / count, y: rect.y + sumY / count };
}

/** El crema de la etiqueta del Casete: no sale en ningún otro sitio de la pantalla. */
const isCassetteLabel = ({ r, g, b }: Rgba) =>
  r > 225 && g > 215 && b > 190 && b < 230 && r - b > 12;

/**
 * El centro de la etiqueta del Casete dentro de `rect`, relativo a `rect`
 * (null si no se ve).
 */
async function cassetteLabelCenter(page: Page, rect: Rect) {
  const pixels = await screenPixels(page, rect);
  const box = { left: Infinity, top: Infinity, right: 0, bottom: 0 };
  let count = 0;
  for (let y = 0; y < pixels.height; y += 2) {
    for (let x = 0; x < pixels.width; x += 2) {
      if (!isCassetteLabel(pixels.at(x, y))) continue;
      box.left = Math.min(box.left, x);
      box.top = Math.min(box.top, y);
      box.right = Math.max(box.right, x);
      box.bottom = Math.max(box.bottom, y);
      count++;
    }
  }
  return count < 100
    ? null
    : { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

test.describe("Audio", () => {
  test("«Audio» abre el panel con el trozo en la parte más fuerte, y el teclado lo mueve y cambia su duración", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await addToneWav(page, {
      name: "Mi canción.wav",
      seconds: 120,
      loudFrom: 40,
      loudTo: 110,
    });

    const panel = page.getByRole("dialog", { name: "Audio" });
    await expect(panel.getByText("Mi canción", { exact: true })).toBeVisible();
    const start = panel.getByRole("slider", { name: "Inicio del trozo" });
    // Al terminar de leer la onda, el trozo pasa al tramo fuerte y suena.
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:40 a 1:40");
    await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();

    await start.focus();
    await page.keyboard.press("ArrowRight");
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:41 a 1:41");

    const length = panel.getByRole("slider", { name: "Duración del trozo" });
    await expect(length).toHaveAttribute("aria-valuetext", "60 segundos");
    await length.focus();
    await page.keyboard.press("Home");
    await expect(length).toHaveAttribute("aria-valuetext", "15 segundos");
    await page.keyboard.press("ArrowRight");
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:41 a 0:57");
    await page.keyboard.press("End");
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:41 a 1:41");
  });

  test("la línea azul se arrastra, y un toque la lleva a otro momento, sin mover el trozo", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await addToneWav(page, {
      name: "Mi canción.wav",
      seconds: 120,
      loudFrom: 40,
      loudTo: 110,
    });
    const panel = page.getByRole("dialog", { name: "Audio" });
    const start = panel.getByRole("slider", { name: "Inicio del trozo" });
    const playhead = panel.getByRole("slider", { name: "Momento que suena" });
    const second = async () =>
      Number(await playhead.getAttribute("aria-valuenow"));
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:40 a 1:40");
    // En pausa, la línea está quieta: el sitio al que llega se puede medir.
    await panel.getByRole("button", { name: "Pausar" }).click();
    const before = await second();
    const box = (await playhead.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    // 4 px por segundo: 30 s más.
    await page.mouse.move(x + 120, y, { steps: 6 });
    // Los tiempos de debajo dan paso al de la línea mientras se arrastra.
    const time = (await playhead.getAttribute("aria-valuetext"))!;
    await expect(panel.getByText(time, { exact: true })).toBeVisible();
    await expect(panel.getByText("0:40 – 1:40")).toBeHidden();
    await page.mouse.up();
    await expect(panel.getByText("0:40 – 1:40")).toBeVisible();
    expect(Math.abs((await second()) - before - 30)).toBeLessThanOrEqual(1);
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:40 a 1:40");

    // Un toque en la onda, 20 s antes, salta a ese punto.
    await page.mouse.click(x + 40, y);
    expect(Math.abs((await second()) - before - 10)).toBeLessThanOrEqual(1);
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:40 a 1:40");
    await expect(panel.getByRole("button", { name: "Pausar" })).toBeHidden();

    // ▶ sigue desde ahí, no desde el inicio.
    await panel.getByRole("button", { name: "Reproducir" }).click();
    await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
    expect(await second()).toBeGreaterThanOrEqual(before + 9);
    // Sonando, el teclado también la mueve, y sigue sonando.
    await playhead.press("Home");
    expect(await second()).toBeLessThan(5);
    await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();
  });

  test("al cerrar el panel sale la píldora: su ▶ suena sin abrirlo y su título lo vuelve a abrir", async ({
    page,
  }) => {
    await openBlankCanvas(page);
    await addToneWav(page, {
      name: "Nota de voz.wav",
      seconds: 30,
      loudFrom: 0,
      loudTo: 30,
    });
    const panel = page.getByRole("dialog", { name: "Audio" });
    await expect(panel.getByRole("button", { name: "Pausar" })).toBeVisible();

    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    const chip = page.getByRole("button", {
      name: "Abrir el audio: Nota de voz",
    });
    await expect(chip).toBeVisible();
    // Al cerrar el panel, se para.
    const play = page.getByRole("button", { name: "Reproducir" });
    await expect(play).toBeVisible();
    await play.click();
    await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();

    await chip.click();
    await expect(panel).toBeVisible();
    await expect(chip).toBeHidden();
  });

  test("un lienzo con audio se exporta como un video que dura lo que el trozo, con su sonido", async ({
    page,
    isMobile,
  }) => {
    // Componer y codificar 450 fotogramas tarda más que un test normal.
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    await addToneWav(page, {
      name: "Mi canción.wav",
      seconds: 40,
      loudFrom: 20,
      loudTo: 35,
    });
    const panel = page.getByRole("dialog", { name: "Audio" });
    // Dura menos de un minuto: empieza entero. Se acorta a 15 s.
    const start = panel.getByRole("slider", { name: "Inicio del trozo" });
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:00 a 0:40");
    await panel
      .getByRole("slider", { name: "Duración del trozo" })
      .press("Home");
    await expect(start).toHaveAttribute("aria-valuetext", "De 0:00 a 0:15");
    await panel.getByRole("button", { name: "Cerrar" }).click();

    // Nada se mueve: va a 30 fps, sin elegir.
    await openMenuItem(page, "Exportar");
    const dialog = page.getByRole("dialog", { name: "Exportar", exact: true });
    await expect(dialog).toContainText(
      "Se guarda en MP4 a 1080 × 1080 px y 30 fps, 15 segundos, con sonido."
    );
    await expect(dialog.getByRole("radio", { name: /fps$/ })).toHaveCount(0);
    await page.keyboard.press("Escape");

    const { bytes } = await exportVideo(page, isMobile);
    const exported = await readVideo(page, bytes, { times: [], points: [] });
    expect(exported.duration).toBeCloseTo(15, 0);
    expect(exported.soundSeconds).toBeCloseTo(15, 0);
  });

  test("en un video, el audio suena con él, y se exporta mezclado con su sonido", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await meterWebAudio(page);
    await openVideo(page);
    await page.getByRole("radio", { name: "Dibujar" }).click();
    await addToneWav(page, {
      name: "Mi canción.wav",
      seconds: 30,
      loudFrom: 10,
      loudTo: 20,
      hz: 1000,
    });
    // Se oye en Reproductor: su título solo está en su barra, sin panel ni
    // píldora.
    await expect(
      page.getByRole("radio", { name: "Reproductor" })
    ).toBeChecked();
    await expect(page.locator('[data-strip="audio"]')).toBeVisible();
    await expect(page.getByText("Mi canción")).toHaveCount(1);
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("button", { name: "Reproducir el video" }).focus();
    await page.keyboard.press("Enter");
    // Solo el audio pasa por Web Audio, y entra en su parte fuerte.
    await expect
      .poll(() => webAudioLevel(page), { intervals: [50] })
      .toBeGreaterThan(0.5);
    // El video dura 2 s: al acabarse, el audio calla con él.
    await expect.poll(() => webAudioLevel(page)).toBe(0);

    const { bytes } = await exportVideo(page, isMobile);
    const [videoTone, songTone] = await toneLevels(page, bytes, [440, 1000]);
    expect(videoTone).toBeGreaterThan(VIDEO.toneLevel);
    expect(songTone).toBeGreaterThan(0.5);
  });

  test("en un video, las asas de su barra eligen cuándo suena y mantenerla pulsada, qué parte; tocar la otra la selecciona, y la papelera lo quita", async ({
    page,
    isMobile,
  }) => {
    await openVideo(page);
    await addToneWav(page, {
      name: "Mi canción.wav",
      seconds: 30,
      loudFrom: 10,
      loudTo: 20,
    });
    const slider = (name: string) => page.getByRole("slider", { name });
    const seconds = async (name: string) =>
      Number(await slider(name).getAttribute("aria-valuenow"));
    // Con la onda leída, suena desde su parte fuerte.
    await expect.poll(() => seconds("Parte del audio")).toBeCloseTo(10, 0);

    const strip = (name: string) => page.locator(`[data-strip="${name}"]`);
    const centerY = (box: Rect) => box.y + box.height / 2;
    const boxOf = async (name: string) => (await strip(name).boundingBox())!;
    const wholeBox = await boxOf("audio");
    const y = centerY(wholeBox);
    await drag(
      page,
      [
        { x: wholeBox.x - 7, y },
        { x: wholeBox.x - 7 + wholeBox.width * 0.4, y },
      ],
      isMobile
    );
    expect(await seconds("Inicio del audio")).toBeGreaterThan(0.6);
    expect(await seconds("Final del audio")).toBeCloseTo(VIDEO.duration, 1);
    // Al soltar, el borde llega a la línea.
    const entersAt = await seconds("Inicio del audio");
    await expect.poll(() => seconds("Momento del video")).toBe(entersAt);

    // Mantenerla pulsada y arrastrar elige otra parte de la canción, sin mover
    // el video; sin mantenerla, se recorre el video.
    const audioBox = await boxOf("audio");
    const at = (fraction: number) => ({
      x: audioBox.x + audioBox.width * fraction,
      y,
    });
    const length = VIDEO.duration - entersAt;
    const part = await seconds("Parte del audio");
    await drag(page, [at(0.8), at(0.5)], isMobile, { holdMs: 500 });
    await expect
      .poll(() => seconds("Parte del audio"))
      .toBeCloseTo(part + 0.3 * length, 1);
    expect(await seconds("Momento del video")).toBe(entersAt);
    const chosen = await seconds("Parte del audio");
    await drag(page, [at(0.9), at(0.2)], isMobile, {
      // Quieto un momento: lanzadas, las barras seguirían.
      beforeRelease: () => page.waitForTimeout(100),
    });
    await expect
      .poll(() => seconds("Momento del video"))
      .toBeGreaterThan(entersAt + 0.5);
    expect(await seconds("Parte del audio")).toBe(chosen);

    const videoBox = await boxOf("video");
    await tapAt(
      page,
      { x: videoBox.x + videoBox.width / 2, y: centerY(videoBox) },
      isMobile
    );
    await expect(slider("Inicio del video")).toBeVisible();
    await page.getByText("Mi canción").click({ force: true });
    await expect(slider("Inicio del audio")).toBeVisible();

    await page.getByRole("button", { name: /^Volumen: / }).click();
    await slider("Volumen del audio").press("Home");
    await expect(
      page.getByRole("button", { name: "Volumen: video 100 %, audio 0 %" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Quitar audio" }).click();
    await expect(strip("audio")).toHaveCount(0);
    await page.getByRole("button", { name: "Deshacer" }).click();
    expect(await seconds("Inicio del audio")).toBeGreaterThan(0.6);
  });

  test("en un video, el disco pone la tarjeta: se ve en Reproductor, sale en el video y se edita en Texto", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openVideo(page);
    // Se mide en cada sección: en Dibujar se ve más grande.
    await page.getByRole("radio", { name: "Dibujar" }).click();
    const canvas = await videoRect(page);
    await addToneWav(page, {
      name: "Marea alta.wav",
      seconds: 5,
      loudFrom: 0,
      loudTo: 5,
    });
    await expect(page.locator('[data-strip="audio"]')).toBeVisible();
    const video = await videoRect(page);
    await page.getByRole("button", { name: "Tarjeta de la canción" }).click();
    const panel = page.getByRole("dialog", { name: "Tarjeta de la canción" });
    await panel.getByRole("radio", { name: "Casete" }).click();
    await expect(panel.getByRole("radio", { name: "Casete" })).toBeChecked();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();
    await expect(
      page.getByRole("radio", { name: "Reproductor" })
    ).toBeChecked();
    await expect.poll(() => cassetteLabelCenter(page, video)).not.toBeNull();
    const label = (await cassetteLabelCenter(page, video))!;

    const { bytes } = await exportVideo(page, isMobile);
    const exported = await readVideo(page, bytes, {
      times: [0.2, 1.5],
      points: [
        {
          x: Math.round((label.x / video.width) * VIDEO.width),
          y: Math.round((label.y / video.height) * VIDEO.height),
        },
      ],
    });
    for (const [color] of exported.colors) {
      expect(isCassetteLabel(color)).toBe(true);
    }

    // Para moverla, se toca en el lienzo: el panel es el mismo.
    await page.getByRole("radio", { name: "Dibujar" }).click();
    await tapAt(
      page,
      pointIn(canvas, label.x / video.width, label.y / video.height),
      isMobile
    );
    await page.getByRole("button", { name: "Estilo de la tarjeta" }).click();
    await expect(panel.getByRole("radio", { name: "Casete" })).toBeChecked();
  });

  test("«Tarjeta en el lienzo» pone la tarjeta; tocarla cambia de estilo y su barra abre el panel", async ({
    page,
    isMobile,
  }) => {
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    await addToneWav(page, {
      name: "Marea alta.wav",
      seconds: 30,
      loudFrom: 0,
      loudTo: 30,
    });
    const panel = page.getByRole("dialog", { name: "Audio" });
    const cardStyles = panel.getByRole("radiogroup", {
      name: "Tarjeta en el lienzo",
    });
    await expect(
      cardStyles.getByRole("radio", { name: "Sin tarjeta" })
    ).toBeChecked();

    await cardStyles.getByRole("radio", { name: "Vinilo" }).click();
    await expect(
      cardStyles.getByRole("radio", { name: "Vinilo" })
    ).toBeChecked();
    await expect(panel.getByRole("radio", { name: "Carátula" })).toBeChecked();

    // «Claro» y «Oscuro» tienen su lista; al cambiar, se conserva el tono.
    const colors = panel.getByRole("radiogroup", { name: "Color" }).last();
    await panel.getByRole("radio", { name: "Claro" }).click();
    await expect(colors.getByRole("radio", { name: "Blanco" })).toBeChecked();
    await colors.getByRole("radio", { name: "Rosa" }).click();
    await panel.getByRole("radio", { name: "Oscuro" }).click();
    await expect(colors.getByRole("radio", { name: "Vino" })).toBeChecked();
    await panel.getByRole("radio", { name: "Carátula" }).click();
    await expect(colors.getByRole("radio", { name: "Vino" })).toHaveCount(0);
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect(panel).toBeHidden();

    // Sale en el documento, seleccionada: su barra no voltea ni duplica.
    await expect.poll(() => darkCenter(page, doc)).not.toBeNull();
    const actions = page.getByRole("toolbar", {
      name: "Acciones del elemento",
    });
    await expect(
      actions.getByRole("button", { name: "Estilo de la tarjeta" })
    ).toBeVisible();
    await expect(actions.getByRole("button", { name: "Voltear" })).toHaveCount(
      0
    );
    await expect(actions.getByRole("button", { name: "Duplicar" })).toHaveCount(
      0
    );

    // Tocarla ya seleccionada la pasa al siguiente estilo.
    const card = await darkCenter(page, doc);
    await tapAt(page, card!, isMobile);
    await actions.getByRole("button", { name: "Estilo de la tarjeta" }).click();
    await expect(panel).toBeVisible();
    await expect(
      cardStyles.getByRole("radio", { name: "Casete" })
    ).toBeChecked();
  });

  test("la tarjeta sale en su sitio en el video exportado", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(120_000);
    if (isMobile) await fakeShareSheet(page);
    await openBlankCanvas(page);
    const doc = await documentRect(page);
    await addToneWav(page, {
      name: "Marea alta.wav",
      seconds: 5,
      loudFrom: 0,
      loudTo: 5,
    });
    const panel = page.getByRole("dialog", { name: "Audio" });
    await panel
      .getByRole("radiogroup", { name: "Tarjeta en el lienzo" })
      .getByRole("radio", { name: "Casete" })
      .click();
    await panel.getByRole("button", { name: "Cerrar" }).click();
    await expect.poll(() => cassetteLabelCenter(page, doc)).not.toBeNull();
    const label = (await cassetteLabelCenter(page, doc))!;

    // El documento en blanco mide 1080 × 1080, como el video.
    const toVideo = (x: number, y: number) => ({
      x: Math.round((x / doc.width) * 1080),
      y: Math.round((y / doc.height) * 1080),
    });
    const { bytes } = await exportVideo(page, isMobile);
    const exported = await readVideo(page, bytes, {
      times: [1],
      points: [
        toVideo(label.x, label.y),
        toVideo(doc.width * 0.03, doc.height * 0.97),
      ],
    });
    expect([exported.width, exported.height]).toEqual([1080, 1080]);
    const [labelColor, cornerColor] = exported.colors[0];
    expect(isCassetteLabel(labelColor)).toBe(true);
    expect(isWhite(cornerColor)).toBe(true);
  });
});
