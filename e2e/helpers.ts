import { expect, type Download, type Page } from "@playwright/test";

export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  width: number;
  height: number;
}

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** Píxeles de una imagen: `at(x, y)` es el color de un punto. */
export interface Pixels {
  width: number;
  height: number;
  at: (x: number, y: number) => Rgba;
}

/** Foto de prueba: 400 × 300, mitad izquierda negra y mitad derecha blanca. */
export const PHOTO = {
  path: "e2e/fixtures/foto.png",
  width: 400,
  height: 300,
} as const;

/** GIF de prueba: 64 × 64, un fotograma rojo y otro azul de 200 ms, en bucle. */
export const GIF_PATH = "e2e/fixtures/animado.gif";

/**
 * Video de prueba: 320 × 240, 2 segundos a 30 fotogramas por segundo, con
 * H.264 y sonido AAC (un tono de 440 Hz). Como la foto, es negro a la
 * izquierda y blanco a la derecha; además, la franja de arriba (1/6 del alto)
 * es roja durante el primer segundo y azul durante el segundo: así se sabe en
 * qué momento del video se está.
 */
export const VIDEO = {
  path: "e2e/fixtures/video.mp4",
  width: 320,
  height: 240,
  duration: 2,
  /** Lo fuerte que suena su tono (valor eficaz, de 0 a 1). */
  toneLevel: 0.283,
} as const;

/**
 * Bytes en base64, para pasarlos entre el test y la página: en un string
 * pasan en un momento. Como array de números (uno por byte), el MP4 de unas
 * manchas animadas (6,5 MB) tardaba más de un minuto en pasar como JSON.
 */
const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = "";
  // Por trozos: `String.fromCharCode` no admite millones de argumentos.
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
};

const base64ToBytes = (base64: string) =>
  Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/**
 * Decodifica un PNG en el navegador (createImageBitmap + canvas): así se leen
 * píxeles sin instalar un decodificador de PNG para Node. `region` limita los
 * datos que vuelven del navegador (una imagen grande serían millones).
 */
export async function readPng(
  page: Page,
  png: Uint8Array,
  region?: Rect
): Promise<Pixels> {
  const result = await page.evaluate(
    async ({ base64, region }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" }),
        { colorSpaceConversion: "none", premultiplyAlpha: "none" }
      );
      const box = region ?? {
        x: 0,
        y: 0,
        width: bitmap.width,
        height: bitmap.height,
      };
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Sin contexto 2D");
      ctx.drawImage(bitmap, 0, 0);
      const { data } = ctx.getImageData(box.x, box.y, box.width, box.height);
      // En base64, como los bytes de ida (ver `bytesToBase64`).
      let binary = "";
      for (let start = 0; start < data.length; start += 0x8000) {
        binary += String.fromCharCode(...data.subarray(start, start + 0x8000));
      }
      return { width: box.width, height: box.height, base64: btoa(binary) };
    },
    { base64: bytesToBase64(png), region }
  );
  const { width, height } = result;
  const data = base64ToBytes(result.base64);
  return {
    width,
    height,
    at: (x, y) => {
      const i = (Math.round(y) * width + Math.round(x)) * 4;
      return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
    },
  };
}

/** Lo que se ve en pantalla dentro de `clip` (en píxeles CSS). */
export async function screenPixels(page: Page, clip: Rect): Promise<Pixels> {
  const png = await page.screenshot({ clip, scale: "css" });
  return readPng(page, png);
}

/** El color que se ve en un punto de la pantalla. */
export async function screenColor(page: Page, { x, y }: Point) {
  return (await screenPixels(page, { x, y, width: 1, height: 1 })).at(0, 0);
}

/**
 * Espera a que el color que se ve en un punto cumpla `predicate` (el lienzo
 * se pinta en el siguiente frame, no al instante).
 */
export const expectColorAt = (
  page: Page,
  point: Point,
  predicate: (color: Rgba) => boolean
) =>
  expect
    .poll(() => screenColor(page, point).then(predicate), {
      message: `color en (${point.x}, ${point.y}): ${predicate.name}`,
    })
    .toBe(true);

export const isWhite = ({ r, g, b }: Rgba) => r > 240 && g > 240 && b > 240;
export const isDark = ({ r, g, b }: Rgba) => r < 60 && g < 60 && b < 60;
export const isRed = ({ r, g, b }: Rgba) => r > 180 && g < 90 && b < 90;
export const isBlue = ({ r, g, b }: Rgba) => b > 180 && r < 90 && g < 90;
/** Tiene color (no es gris): el canal más alto y el más bajo se separan. */
export const isColorful = ({ r, g, b }: Rgba) =>
  Math.max(r, g, b) - Math.min(r, g, b) > 60;

/** Lo que mide la zona del lienzo (el <main> del editor). */
export async function stageRect(page: Page): Promise<Rect> {
  const box = await page.getByRole("main").boundingBox();
  if (!box) throw new Error("No se ve el lienzo");
  return box;
}

/**
 * El centro del documento ajustado. El lienzo ocupa toda la pantalla y el
 * ajuste deja libre la cabecera: el documento queda centrado entre la
 * cabecera y el borde de abajo o, en Reproductor, los botones de encima de sus
 * barras.
 */
export async function fittedCenter(page: Page): Promise<Point> {
  const stage = await stageRect(page);
  // Su alto de layout: la cabecera entra con una animación (translateY) y su
  // posición en pantalla puede no ser la final todavía.
  const headerHeight = await page
    .getByRole("banner")
    .evaluate((header) => (header as HTMLElement).offsetHeight);
  const isInPlayer = await page
    .getByRole("group", { name: "Reproducción del video" })
    .isVisible();
  const playerHeight = isInPlayer
    ? await page.getByRole("main").evaluate((main) => {
        const style = getComputedStyle(main);
        const read = (name: string) =>
          parseFloat(style.getPropertyValue(name)) || 0;
        return read("--footer-height") + read("--player-controls-height");
      })
    : 0;
  return {
    x: Math.round(stage.x + stage.width / 2),
    y: Math.round(stage.y + (headerHeight + stage.height - playerHeight) / 2),
  };
}

/**
 * Dónde se ve el documento ajustado: el rectángulo blanco alrededor de su
 * centro (vale con el documento aún en blanco). Se busca en una fila y una
 * columna que pasan por el centro.
 *
 * El ancho se mide hacia la derecha y el alto hacia arriba, y se duplican:
 * en el móvil, el slider de tamaño tapa el borde izquierdo, y abajo el
 * documento puede quedar bajo la barra de herramientas, que flota encima.
 */
export async function documentRect(page: Page): Promise<Rect> {
  const stage = await stageRect(page);
  const center = await fittedCenter(page);
  const row = await screenPixels(page, {
    x: stage.x,
    y: center.y,
    width: Math.floor(stage.width),
    height: 1,
  });
  const column = await screenPixels(page, {
    x: center.x,
    y: stage.y,
    width: 1,
    height: Math.floor(stage.height),
  });
  const whiteRun = (length: number, at: (i: number) => Rgba, from: number) => {
    let start = from;
    let end = from;
    while (start > 0 && isWhite(at(start - 1))) start--;
    while (end < length - 1 && isWhite(at(end + 1))) end++;
    return { start, end };
  };
  const across = whiteRun(row.width, (i) => row.at(i, 0), center.x - stage.x);
  const down = whiteRun(
    column.height,
    (i) => column.at(0, i),
    center.y - stage.y
  );
  const halfWidth = across.end - (center.x - stage.x);
  const halfHeight = center.y - stage.y - down.start;
  // Simétrico respecto al centro: pointIn(rect, 0.5, 0.5) cae justo en él.
  return {
    x: center.x - halfWidth,
    y: center.y - halfHeight,
    width: halfWidth * 2,
    height: halfHeight * 2,
  };
}

/**
 * Dónde se ve la foto de prueba (`PHOTO`) ajustada, sin nada encima. Como
 * `documentRect`, pero se mide en la mitad derecha, la blanca: por el centro
 * pasa el borde entre el negro y el blanco.
 */
export async function photoRect(page: Page): Promise<Rect> {
  const stage = await stageRect(page);
  const center = await fittedCenter(page);
  // Un poco a la derecha del borde, ya en el blanco.
  const x = center.x + 4;
  const row = await screenPixels(page, {
    x,
    y: center.y,
    width: Math.floor(stage.x + stage.width - x),
    height: 1,
  });
  const column = await screenPixels(page, {
    x,
    y: stage.y,
    width: 1,
    height: Math.floor(center.y - stage.y),
  });
  let right = 0;
  while (right < row.width - 1 && isWhite(row.at(right + 1, 0))) right++;
  let top = column.height - 1;
  while (top > 0 && isWhite(column.at(0, top - 1))) top--;
  const halfWidth = x + right - center.x;
  const halfHeight = center.y - (stage.y + top);
  return {
    x: center.x - halfWidth,
    y: center.y - halfHeight,
    width: halfWidth * 2,
    height: halfHeight * 2,
  };
}

/** Un punto del documento en proporción (0–1) de su ancho y su alto. */
export const pointIn = (rect: Rect, fx: number, fy: number): Point => ({
  x: Math.round(rect.x + rect.width * fx),
  y: Math.round(rect.y + rect.height * fy),
});

const STEPS = 12;

/** Los puntos intermedios de un recorrido (para que parezca un gesto real). */
const interpolate = (points: Point[]) =>
  points.slice(1).flatMap((to, index) => {
    const from = points[index];
    return Array.from({ length: STEPS }, (_, step) => ({
      x: from.x + ((to.x - from.x) * (step + 1)) / STEPS,
      y: from.y + ((to.y - from.y) * (step + 1)) / STEPS,
    }));
  });

/**
 * Arrastra por `points`: con el ratón en escritorio, con un dedo en el móvil
 * (eventos táctiles reales por el protocolo de DevTools: Playwright no tiene
 * gestos de arrastre táctil).
 *
 * - `holdMs`: cuánto se mantiene pulsado antes de moverse (las listas que se
 *   ordenan arrastrando esperan a que se mantenga pulsado con el dedo, para
 *   que el panel se pueda desplazar).
 * - `beforeRelease`: se espera a que termine antes de soltar.
 */
export async function drag(
  page: Page,
  points: Point[],
  touch: boolean,
  {
    holdMs = 0,
    beforeRelease,
  }: { holdMs?: number; beforeRelease?: () => Promise<void> } = {}
) {
  const [start] = points;
  if (!touch) {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.waitForTimeout(holdMs);
    for (const point of interpolate(points)) {
      await page.mouse.move(point.x, point.y);
    }
    await beforeRelease?.();
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const touchEvent = (
    type: "touchStart" | "touchMove" | "touchEnd",
    touchPoints: Point[]
  ) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touchEvent("touchStart", [start]);
  await page.waitForTimeout(holdMs);
  for (const point of interpolate(points)) {
    await touchEvent("touchMove", [point]);
  }
  await beforeRelease?.();
  await touchEvent("touchEnd", []);
  await cdp.detach();
}

/** Pellizco con dos dedos: se separan (acercar) o se juntan (alejar). */
export async function pinch(
  page: Page,
  center: Point,
  from: number,
  to: number
) {
  const cdp = await page.context().newCDPSession(page);
  const fingers = (distance: number) => [
    { x: center.x - distance / 2, y: center.y, id: 0 },
    { x: center.x + distance / 2, y: center.y, id: 1 },
  ];
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: fingers(from),
  });
  for (let step = 1; step <= STEPS; step++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: fingers(from + ((to - from) * step) / STEPS),
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
}

/** Un toque (dedo) o clic (ratón) en un punto. */
export async function tapAt(page: Page, point: Point, touch: boolean) {
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

/**
 * El menú ⋮ del documento, a la derecha de la cabecera.
 */
export const documentMenuButton = (page: Page) =>
  page
    .getByRole("toolbar", { name: "Opciones del documento" })
    .getByRole("button", { name: "Más opciones", exact: true });

/** Elige una opción del menú ⋮ del documento (p. ej. "Exportar" o "Volver al inicio"). */
export async function openMenuItem(page: Page, name: string) {
  await documentMenuButton(page).click();
  await page.getByRole("menuitem", { name }).click();
}

/**
 * Elige un pincel de la biblioteca (con un pincel activo, no un borrador).
 * `group` es el grupo donde está («Realistas»), si no es el que sale al abrir.
 */
export async function chooseBrush(page: Page, name: string, group?: string) {
  // El pincel activo se vuelve a pulsar para abrir la biblioteca.
  await page.getByRole("button", { name: /^Pincel: / }).click();
  const library = page.getByRole("dialog", { name: "Pinceles" });
  if (group) await library.getByRole("radio", { name: group }).click();
  await library.getByRole("button", { name, exact: true }).click();
  await library.getByRole("button", { name: "Cerrar" }).click();
  await expect(library).toBeHidden();
  await expect(
    page.getByRole("button", { name: `Pincel: ${name}` })
  ).toHaveAttribute("aria-pressed", "true");
}

/** Empieza un lienzo en blanco desde el inicio y espera a que se vea. */
export async function openBlankCanvas(
  page: Page,
  preset = "Publicación de Instagram"
) {
  await page.goto("/");
  await page.getByRole("button", { name: new RegExp(`^${preset},`) }).click();
  await expect(documentMenuButton(page)).toBeVisible();
  await expectDocumentVisible(page);
}

/**
 * Acerca el lienzo hasta el zoom máximo (400 %) con «Acercar» del menú de la
 * vista, y cierra el menú.
 */
export async function zoomToMax(page: Page) {
  await page.getByRole("button", { name: "Más opciones de la vista" }).click();
  const menu = page.getByRole("menu");
  const zoomIn = menu.getByRole("menuitem", { name: "Acercar" });
  // Acercar deja el menú abierto: se pulsa hasta que ya no se puede.
  for (let press = 0; press < 40; press++) {
    if ((await zoomIn.getAttribute("aria-disabled")) === "true") break;
    await zoomIn.click();
  }
  await expect(menu.getByText(/^Zoom:/)).toHaveText("Zoom: 400 %");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
}

/** Abre la foto de prueba con el botón "Abrir una foto". */
export async function openPhoto(page: Page) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Abrir una foto" }).click();
  await (await chooser).setFiles(PHOTO.path);
  await expect(documentMenuButton(page)).toBeVisible();
}

/**
 * Inserta un archivo (una imagen, un GIF o un sticker), o varios a la vez,
 * con «Archivos», del menú «Insertar» de la cabecera, desde el
 * modo en que esté (al abrir un lienzo, Dibujar). Al insertarlo, la app pasa
 * a modo Texto.
 */
export async function insertFile(page: Page, path: string | string[]) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Insertar", exact: true }).click();
  await page.getByRole("button", { name: "Archivos" }).click();
  await (await chooser).setFiles(path);
  await expect(page.getByRole("radio", { name: "Texto" })).toBeChecked();
}

/**
 * El panel que se abre al insertar algo (p. ej. «Hora»), cuando ya atiende lo
 * que se escribe. Tiene que tener el foco, que Radix le da después de
 * pintarse. Y la barra de Dibujar tiene que haberse ido: sale con una View
 * Transition y, hasta que el navegador la prepara (unos 200 ms), React no
 * recibe ningún evento y después devuelve el foco a donde estaba.
 */
export async function insertedPanel(page: Page, name: string) {
  const panel = page.getByRole("dialog", { name });
  await expect(panel).toBeFocused();
  await expect(
    page.getByRole("toolbar", {
      name: "Herramientas de dibujo",
      // En el móvil, el panel tapa lo demás para el lector de pantalla.
      includeHidden: true,
    })
  ).toHaveCount(0);
  return panel;
}

/**
 * Mira el punto una y otra vez hasta ver los dos colores de los archivos
 * animados de prueba (el GIF y el sticker: rojo y azul, 200 ms cada uno).
 */
export const expectBothColorsAt = (page: Page, point: Point) => {
  const seen = new Set<string>();
  return expect
    .poll(
      async () => {
        const color = await screenColor(page, point);
        if (isRed(color)) seen.add("rojo");
        if (isBlue(color)) seen.add("azul");
        return [...seen].sort();
      },
      { intervals: [50], message: "la animación cambia de fotograma" }
    )
    .toEqual(["azul", "rojo"]);
};

/** Abre el video de prueba con el botón "Agregar video". */
export async function openVideo(page: Page) {
  await page.goto("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Agregar video" }).click();
  await (await chooser).setFiles(VIDEO.path);
  // La app espera el primer fotograma unos 8 s (`FIRST_FRAME_TIMEOUT` en
  // `openVideoFile.ts`, dos veces). Con muchos navegadores a la vez, Edge
  // puede tardar más de los 5 s que espera Playwright por defecto.
  await expect(documentMenuButton(page)).toBeVisible({ timeout: 15_000 });
}

/**
 * Cambia de sección con el selector de la cabecera. Un video se abre en
 * «Reproductor», donde no se dibuja. Espera a que la barra de Dibujar haya
 * llegado o se haya ido (ver `insertedPanel`).
 */
export async function openSection(page: Page, name: "Reproductor" | "Dibujar") {
  const section = page.getByRole("radio", { name });
  await section.click();
  await expect(section).toBeChecked();
  await expect(
    page.getByRole("toolbar", { name: "Herramientas de dibujo" })
  ).toHaveCount(name === "Dibujar" ? 1 : 0);
}

/**
 * Dónde se ve el video de prueba ajustado. Su centro es el del ajuste y su
 * proporción se conoce: basta medir el ancho de su mitad derecha, que es
 * blanca (a la izquierda es negro, como el fondo de la app). Se mide algo por
 * debajo del centro, donde no llega el ▶ de «Reproductor».
 */
export async function videoRect(page: Page): Promise<Rect> {
  const stage = await stageRect(page);
  const center = await fittedCenter(page);
  // Unos píxeles a la derecha del centro: justo en él cambia de negro a blanco.
  const from = center.x + 4;
  const y = center.y + 48;
  await expectColorAt(page, { x: from, y }, isWhite);
  const row = await screenPixels(page, {
    x: from,
    y,
    width: Math.floor(stage.x + stage.width - from),
    height: 1,
  });
  let end = 0;
  while (end < row.width - 1 && isWhite(row.at(end + 1, 0))) end++;
  const halfWidth = from + end - center.x;
  const halfHeight = (halfWidth * VIDEO.height) / VIDEO.width;
  return {
    x: center.x - halfWidth,
    y: center.y - halfHeight,
    width: halfWidth * 2,
    height: halfHeight * 2,
  };
}

/** Espera a que el lienzo muestre el documento (blanco en el centro). */
export async function expectDocumentVisible(page: Page) {
  const stage = await stageRect(page);
  await expect
    .poll(() =>
      screenColor(page, {
        x: stage.x + stage.width / 2,
        y: stage.y + stage.height / 2,
      }).then(isWhite)
    )
    .toBe(true);
}

/** Los bytes de un archivo descargado. */
export async function downloadBytes(download: Download) {
  const chunks: Uint8Array[] = [];
  for await (const chunk of await download.createReadStream()) {
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(chunks.reduce((sum, c) => sum + c.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

/** Cuántos píxeles de `rect` (en pantalla) cumplen `predicate`. */
export async function countPixels(
  page: Page,
  rect: Rect,
  predicate: (color: Rgba) => boolean
) {
  const pixels = await screenPixels(page, rect);
  let count = 0;
  for (let y = 0; y < pixels.height; y++) {
    for (let x = 0; x < pixels.width; x++) {
      if (predicate(pixels.at(x, y))) count++;
    }
  }
  return count;
}

/** Distancia entre dos colores (0 = iguales). */
export const colorDistance = (a: Rgba, b: Omit<Rgba, "a">) =>
  Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

/** Lo que recibe la hoja de compartir del móvil (ver `fakeShareSheet`). */
interface SharedFile {
  name: string;
  type: string;
  /** Los bytes en base64 (ver `bytesToBase64`). */
  base64: string;
}

declare global {
  interface Window {
    __shared?: SharedFile;
    __setKeyboardHeight?: (height: number) => void;
  }
}

/**
 * En el móvil, exportar abre la hoja de compartir del sistema, que un
 * navegador automatizado no tiene: se cambia por una que guarda el archivo
 * para leerlo desde el test. Llamar antes de abrir la página.
 */
export async function fakeShareSheet(page: Page) {
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async (data?: ShareData) => {
      const file = data?.files?.[0];
      if (!file) throw new Error("Sin archivo para compartir");
      // «data:<tipo>;base64,<bytes>»: se queda lo de después de la coma.
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      window.__shared = {
        name: file.name,
        type: file.type,
        base64: dataUrl.slice(dataUrl.indexOf(",") + 1),
      };
    };
  });
}

/**
 * Un teclado del móvil falso (Playwright no abre ninguno): un `visualViewport`
 * que se encoge y avisa con `resize`, como el del navegador. Va antes de abrir
 * la página; el alto se cambia con `setKeyboardHeight`.
 */
export const fakeKeyboard = (page: Page) =>
  page.addInitScript(() => {
    const viewport = new EventTarget();
    let keyboardHeight = 0;
    Object.defineProperties(viewport, {
      offsetTop: { get: () => 0 },
      offsetLeft: { get: () => 0 },
      width: { get: () => window.innerWidth },
      height: { get: () => window.innerHeight - keyboardHeight },
      scale: { get: () => 1 },
    });
    Object.defineProperty(window, "visualViewport", { value: viewport });
    window.__setKeyboardHeight = (height) => {
      keyboardHeight = height;
      viewport.dispatchEvent(new Event("resize"));
    };
  });

/** Abre el teclado falso (0 = lo cierra). Devuelve dónde empieza. */
export const setKeyboardHeight = (page: Page, height: number) =>
  page.evaluate((keyboardHeight) => {
    window.__setKeyboardHeight?.(keyboardHeight);
    return window.innerHeight - keyboardHeight;
  }, height);

/**
 * Exporta con el diálogo (con otro nombre si se pasa `fileName`) y devuelve
 * el archivo: en escritorio se descarga; en el móvil va a la hoja de
 * compartir (falsa, ver `fakeShareSheet`). Con algo que se mueve, el diálogo
 * deja elegir entre imagen y video: elige imagen.
 */
export async function exportImage(
  page: Page,
  isMobile: boolean,
  fileName?: string
) {
  await openMenuItem(page, "Exportar");
  const dialog = page.getByRole("dialog", { name: /^Exportar( imagen)?$/ });
  await expect(dialog).toBeVisible();
  const imageOption = dialog.getByRole("radio", { name: "Imagen" });
  if (await imageOption.isVisible()) await imageOption.click();
  if (fileName !== undefined) {
    await dialog
      .getByRole("textbox", { name: "Nombre del archivo" })
      .fill(fileName);
  }
  const submit = dialog.getByRole("button", { name: "Exportar" });
  if (!isMobile) {
    const download = page.waitForEvent("download");
    await submit.click();
    const file = await download;
    return { name: file.suggestedFilename(), bytes: await downloadBytes(file) };
  }
  await submit.click();
  const shared = await page.waitForFunction(() => window.__shared);
  const { name, type, base64 } = (await shared.jsonValue()) as SharedFile;
  expect(type).toBe("image/png");
  return { name, bytes: base64ToBytes(base64) };
}

/**
 * Exporta el video con el diálogo y devuelve el archivo, como `exportImage`.
 * Con `frameRate`, antes elige esos fps. En el móvil, si la exportación tardó
 * más de lo que dura el último toque, el diálogo pide otro ("Compartir o
 * guardar") antes de abrir la hoja.
 */
export async function exportVideo(
  page: Page,
  isMobile: boolean,
  { frameRate, seconds }: { frameRate?: number; seconds?: number } = {}
) {
  await openMenuItem(page, "Exportar");
  // «Exportar video» con un video abierto; solo «Exportar» en un lienzo con
  // GIFs o stickers, que deja elegir entre imagen y video.
  const dialog = page.getByRole("dialog", { name: /^Exportar( video)?$/ });
  if (frameRate !== undefined) {
    await dialog.getByRole("radio", { name: `${frameRate} fps` }).click();
  }
  if (seconds !== undefined) {
    await dialog.getByRole("radio", { name: `${seconds} segundos` }).click();
  }
  const submit = dialog.getByRole("button", { name: "Exportar" });
  if (!isMobile) {
    const download = page.waitForEvent("download");
    await submit.click();
    const file = await download;
    return { name: file.suggestedFilename(), bytes: await downloadBytes(file) };
  }
  await submit.click();
  const ready = dialog.getByRole("button", { name: "Compartir o guardar" });
  const hasShared = () => page.evaluate(() => Boolean(window.__shared));
  // En la CI, sin GPU, componer y codificar los 900 fotogramas de una
  // animación (15 s a 60 fps) pasa de 30 s. En escritorio no hay límite
  // propio: espera la descarga hasta el del test.
  await expect
    .poll(async () => (await hasShared()) || (await ready.isVisible()), {
      timeout: 90_000,
    })
    .toBe(true);
  if (!(await hasShared())) await ready.click();
  const shared = await page.waitForFunction(() => window.__shared);
  const { name, type, base64 } = (await shared.jsonValue()) as SharedFile;
  expect(type).toBe("video/mp4");
  return { name, bytes: base64ToBytes(base64) };
}

/**
 * Los archivos de la carpeta de trabajo de la app en el disco del navegador
 * (OPFS, ver src/lib/scratchDirectory.ts): ahí se escribe un video al
 * exportarlo.
 */
export const scratchFileNames = (page: Page) =>
  page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle("archivos-de-trabajo", {
      create: true,
    });
    const names: string[] = [];
    for await (const name of directory.keys()) names.push(name);
    return names;
  });

/** Deja medir lo que suena por Web Audio (`webAudioLevel`). Antes de abrir la app. */
export const meterWebAudio = (page: Page) =>
  page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (
      this: AudioNode,
      target: AudioNode
    ) => AudioNode;
    AudioNode.prototype.connect = function (
      this: AudioNode,
      target: AudioNode
    ) {
      // Al preparar o exportar el audio, el contexto no suena.
      if (
        target instanceof AudioDestinationNode &&
        this.context instanceof AudioContext
      ) {
        const meter = this.context.createAnalyser();
        connect.call(this, meter);
        Object.assign(window, { meter });
      }
      return connect.call(this, target);
    } as typeof AudioNode.prototype.connect;
  });

/** Lo fuerte que sale ahora el sonido por Web Audio (0 si nada pasa por él). */
export const webAudioLevel = (page: Page) =>
  page.evaluate(() => {
    const { meter } = window as { meter?: AnalyserNode };
    if (!meter) return 0;
    const samples = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(samples);
    return Math.hypot(...samples) / Math.sqrt(samples.length);
  });

/** La amplitud (0–1) de cada tono de `tones` (Hz) en el sonido de un video. */
export const toneLevels = (page: Page, bytes: Uint8Array, tones: number[]) =>
  page.evaluate(
    async ({ base64, tones }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const context = new OfflineAudioContext(1, 1, 48_000);
      const sound = await context.decodeAudioData(bytes.buffer);
      const samples = sound.getChannelData(0);
      return tones.map((hz) => {
        let [cosine, sine] = [0, 0];
        samples.forEach((sample, index) => {
          const angle = (2 * Math.PI * hz * index) / sound.sampleRate;
          cosine += sample * Math.cos(angle);
          sine += sample * Math.sin(angle);
        });
        return (2 * Math.hypot(cosine, sine)) / samples.length;
      });
    },
    { base64: bytesToBase64(bytes), tones }
  );

/** Lo que se lee de un video exportado (ver `readVideo`). */
export interface VideoContents {
  width: number;
  height: number;
  /** Duración, en segundos. */
  duration: number;
  /** Los colores de `points` en cada momento de `times` (`colors[t][p]`). */
  colors: Rgba[][];
  /** Duración del sonido, en segundos (0 si no tiene). */
  soundSeconds: number;
}

/**
 * Abre un video en el navegador (un `<video>` con sus bytes) y lee sus
 * medidas, su duración, los colores de algunos puntos en algunos momentos y
 * si tiene sonido. Falla si el navegador no lo puede reproducir.
 *
 * Cada color se lee en el aviso de `requestVideoFrameCallback`, con el
 * fotograma ya en pantalla: tras un salto, con el evento `seeked` no basta
 * (con mucha carga salía vacío, o el fotograma anterior).
 */
export const readVideo = (
  page: Page,
  bytes: Uint8Array,
  { times, points }: { times: number[]; points: Point[] }
): Promise<VideoContents> =>
  page.evaluate(
    async ({ base64, times, points }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const blob = new Blob([bytes], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);
      const video = document.createElement("video");
      video.muted = true;
      video.preload = "auto";
      // En la página, para que el navegador pinte cada fotograma.
      video.style.cssText = "position: fixed; top: 0; left: 0; width: 64px";
      document.body.append(video);
      video.src = url;
      await new Promise((resolve, reject) => {
        video.onloadeddata = resolve;
        video.onerror = () =>
          reject(new Error("El navegador no puede reproducir el video"));
      });
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Sin contexto 2D");

      const readPoints = () => {
        ctx.drawImage(video, 0, 0);
        return points.map(({ x, y }) => {
          const [r, g, b, a] = ctx.getImageData(x, y, 1, 1).data;
          return { r, g, b, a };
        });
      };
      const colorsAt = (time: number) =>
        new Promise<ReturnType<typeof readPoints>>((resolve) => {
          const waitForFrame = () =>
            video.requestVideoFrameCallback((_now, { mediaTime }) => {
              // El primer aviso puede ser el del fotograma de antes del salto.
              if (Math.abs(mediaTime - time) > 0.1) waitForFrame();
              else resolve(readPoints());
            });
          waitForFrame();
          video.currentTime = time;
        });
      const colors = [];
      for (const time of times) colors.push(await colorsAt(time));

      let soundSeconds = 0;
      try {
        const context = new OfflineAudioContext(1, 1, 48_000);
        const sound = await context.decodeAudioData(await blob.arrayBuffer());
        soundSeconds = sound.duration;
      } catch {
        // Sin pista de sonido.
      }
      video.remove();
      URL.revokeObjectURL(url);
      return {
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
        colors,
        soundSeconds,
      };
    },
    { base64: bytesToBase64(bytes), times, points }
  );

/** Ancho y alto de un PNG, leídos de su cabecera (el bloque IHDR). */
export function pngSize(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  expect(Array.from(bytes.slice(0, 8))).toEqual(signature);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Un fotograma de un video: su momento y el color de un punto. */
export interface FrameColor {
  time: number;
  color: Rgba;
}

/**
 * Recorre los fotogramas de un video de `frameRate` fotogramas por segundo,
 * hasta `untilSeconds`, y apunta de cada uno su momento exacto y el color de
 * `point`.
 *
 * Con el video en pausa, salta a la mitad de cada fotograma y lo pinta en el
 * aviso de `requestVideoFrameCallback`, que llega con ese fotograma ya en
 * pantalla y dice su momento. Hay que hacerlo así:
 * - tras un salto, sin esperar ese aviso, el `<video>` a veces aún muestra el
 *   fotograma anterior;
 * - reproduciendo, con mucha carga, al pintar a veces ya muestra el siguiente.
 */
export const readEveryFrame = (
  page: Page,
  bytes: Uint8Array,
  point: Point,
  { frameRate, untilSeconds }: { frameRate: number; untilSeconds: number }
): Promise<FrameColor[]> =>
  page.evaluate(
    async ({ base64, point, frameRate, untilSeconds }) => {
      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const video = document.createElement("video");
      video.muted = true;
      // En la página, para que el navegador pinte cada fotograma.
      video.style.cssText = "position: fixed; top: 0; left: 0; width: 64px";
      document.body.append(video);
      const url = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
      video.src = url;
      await new Promise((resolve, reject) => {
        video.onloadeddata = resolve;
        video.onerror = () =>
          reject(new Error("El navegador no puede reproducir el video"));
      });
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Sin contexto 2D");

      const frames: { time: number; color: Rgba }[] = [];
      const frameCount = Math.round(untilSeconds * frameRate);
      for (let index = 0; index < frameCount; index++) {
        const frame = new Promise<{ time: number; color: Rgba }>((resolve) =>
          video.requestVideoFrameCallback((_now, { mediaTime }) => {
            ctx.drawImage(video, 0, 0);
            const [r, g, b, a] = ctx.getImageData(point.x, point.y, 1, 1).data;
            resolve({ time: mediaTime, color: { r, g, b, a } });
          })
        );
        video.currentTime = (index + 0.5) / frameRate;
        frames.push(await frame);
      }
      video.remove();
      URL.revokeObjectURL(url);
      return frames;
    },
    { base64: bytesToBase64(bytes), point, frameRate, untilSeconds }
  );

/**
 * El color de los archivos animados de prueba (el GIF y el sticker) en un
 * momento del video: cambian cada 200 ms, es decir, cada 12 fotogramas a 60
 * fps.
 */
const testAnimationColorAt = (seconds: number) =>
  Math.floor(Math.round(seconds * 60) / 12) % 2 === 0 ? "rojo" : "azul";

/**
 * Exporta como video un lienzo de 1080 × 1080 con un archivo animado de prueba
 * (el GIF o el sticker) en el centro, y comprueba el MP4: su duración, sin sonido y,
 * en cada fotograma de los dos primeros segundos, su momento (uno cada
 * 1/`frameRate` s) y el color que toca. Por defecto, a los 60 fps que vienen
 * y los 15 s que vienen marcados; con otro `frameRate` u otros `seconds`,
 * antes los elige.
 */
export async function expectCanvasExportsAnimation(
  page: Page,
  isMobile: boolean,
  {
    frameRate = 60,
    seconds = 15,
  }: { frameRate?: number; seconds?: number } = {}
) {
  await openMenuItem(page, "Exportar");
  const dialog = page.getByRole("dialog", { name: "Exportar", exact: true });
  await expect(dialog).toContainText(
    "Se guarda en MP4 a 1080 × 1080 px y 60 fps, 15 segundos, sin sonido."
  );
  await expect(dialog.getByRole("radio", { name: "Video" })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "60 fps" })).toBeChecked();
  await page.keyboard.press("Escape");

  const { name, bytes } = await exportVideo(page, isMobile, {
    frameRate,
    seconds,
  });
  expect(name).toMatch(/^dibujo-\d{4}-\d{2}-\d{2}\.mp4$/);
  const exported = await readVideo(page, bytes, { times: [], points: [] });
  expect(exported.width).toBe(1080);
  expect(exported.height).toBe(1080);
  expect(exported.duration).toBeCloseTo(seconds, 0);
  expect(exported.soundSeconds).toBe(0);

  // El archivo animado está en el centro del documento. En cada fotograma de
  // los dos primeros segundos sale el color que le toca en ese momento.
  const frames = await readEveryFrame(
    page,
    bytes,
    { x: 540, y: 540 },
    { frameRate, untilSeconds: 2 }
  );
  expect(frames).toHaveLength(2 * frameRate);
  // Uno cada 1/frameRate s: a otro ritmo, los saltos caerían en otros momentos.
  const offBeat = frames.filter(
    ({ time }, index) => Math.abs(time - index / frameRate) > 0.002
  );
  expect(offBeat).toEqual([]);
  const wrong = frames.filter(({ time, color }) =>
    testAnimationColorAt(time) === "rojo" ? !isRed(color) : !isBlue(color)
  );
  expect(wrong).toEqual([]);
}

/** El dibujo guardado en el navegador (null si no hay ninguno). */
export const readSavedDrawing = (page: Page) =>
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
      /** El título de cada entrada que lo tiene (un marco, una notificación). */
      titles: entries.flatMap(({ title }) => (title ? [title] : [])),
      videoSeconds: drawing.videoSeconds as number,
    };
  });
