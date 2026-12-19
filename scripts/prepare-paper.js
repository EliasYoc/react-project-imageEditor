/**
 * Prepara el papel de un pincel «Realistas» a partir del mapa de relieve de
 * un papel de verdad, y lo deja en `src/editor/engine/brushes/papers/`.
 *
 * Uso: node scripts/prepare-paper.js <papel> <relieve.png|.jpg>
 *
 * - graphite: Paper001 de ambientCG (CC0, https://ambientcg.com/view?id=Paper001).
 *   Descarga «Paper001_2K-PNG.zip» y pasa su «Paper001_2K-PNG_Displacement.png».
 * - watercolor: SOLO PARA DESARROLLO. Una foto de papel de acuarela de
 *   TilingTextures (1024 × 1024), que no deja repartir el archivo: por eso
 *   sale en `papers/dev/`, que no está en git. Hay que cambiarla por un
 *   papel que se pueda publicar (ver PENDIENTES.md). De una foto se usa el
 *   brillo como relieve: las sombras de los poros hacen de huecos.
 *
 * El proceso se hace en Edge (con Playwright, como los e2e), que lee el PNG
 * de 16 bits y escribe WebP sin instalar nada más.
 */
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Lado de la textura que usa el motor (`PAPER_SIZE` en paperGrain.ts). */
const PAPER_SIDE = 512;

/**
 * De dónde sale cada papel: el cuadrado del relieve que se usa (sin los
 * bordes, que en Paper001 tienen manchas a la derecha y abajo).
 */
const PAPERS = {
  graphite: {
    output: "src/editor/engine/brushes/papers/graphite-paper.webp",
    crop: { x: 420, y: 48, side: 1024 },
  },
  // Ya se repite sin costuras: se usa entera.
  watercolor: {
    output: "src/editor/engine/brushes/papers/dev/watercolor-paper.webp",
    crop: { x: 0, y: 0, side: 1024 },
  },
};

/** El tipo de imagen, para leerla desde un data URL. */
const imageType = (path) =>
  /\.jpe?g$/i.test(path) ? "image/jpeg" : "image/png";

/**
 * Radio, en píxeles de la textura, de lo que se quita como «baja frecuencia»:
 * las ondas grandes del papel fotografiado. Al repetirse en mosaico, una
 * zona más alta o más baja se vería como un dibujo que se repite.
 */
const LOW_FREQUENCY_RADIUS = 32;

/**
 * Calidad del WebP: con 0,85 el error medio al leerlo es de unos 3 niveles de
 * 255 y las alturas siguen igual de repartidas; pesa ~160 kB.
 */
const WEBP_QUALITY = 0.85;

/**
 * Se ejecuta en la página: recorta y reduce el relieve, quita sus ondas
 * grandes, lo hace repetible sin costuras, lo ecualiza y lo pasa a WebP.
 * Devuelve el WebP en base64. No puede usar nada de fuera de la función.
 */
const processPaperInPage = async ({ dataUrl, crop, side, radius, quality }) => {
  const readCrop = async () => {
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image,
      crop.x,
      crop.y,
      crop.side,
      crop.side,
      0,
      0,
      side,
      side
    );
    const pixels = ctx.getImageData(0, 0, side, side).data;
    return Float32Array.from({ length: side * side }, (_, i) => pixels[i * 4]);
  };

  // Media de una caja de ±radius, que da la vuelta por los bordes.
  const boxBlur = (values) => {
    const width = 2 * radius + 1;
    const rows = new Float32Array(side * side);
    const result = new Float32Array(side * side);
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        let total = 0;
        for (let k = -radius; k <= radius; k++)
          total += values[y * side + ((x + k + side) % side)];
        rows[y * side + x] = total / width;
      }
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        let total = 0;
        for (let k = -radius; k <= radius; k++)
          total += rows[((y + k + side) % side) * side + x];
        result[y * side + x] = total / width;
      }
    return result;
  };

  const removeLowFrequencies = (values) => {
    // Dos pasadas de caja: un desenfoque suave, sin bordes marcados.
    const low = boxBlur(boxBlur(values));
    return values.map((value, i) => value - low[i]);
  };

  // Mezcla cuatro copias: la original y las desplazadas media vuelta en x, en
  // y y en las dos. Cada una pesa 0 donde tiene sus costuras (sin² en su
  // propio eje), y los pesos suman 1. Se divide por la raíz de la suma de sus
  // cuadrados para que la mezcla no quede más lisa que el original.
  const makeSeamless = (values) => {
    const half = side / 2;
    const result = new Float32Array(side * side);
    for (let y = 0; y < side; y++)
      for (let x = 0; x < side; x++) {
        const ownX = Math.sin((Math.PI * (x + 0.5)) / side) ** 2;
        const ownY = Math.sin((Math.PI * (y + 0.5)) / side) ** 2;
        let total = 0;
        let squares = 0;
        for (const [shiftX, weightX] of [
          [0, ownX],
          [half, 1 - ownX],
        ])
          for (const [shiftY, weightY] of [
            [0, ownY],
            [half, 1 - ownY],
          ]) {
            const weight = weightX * weightY;
            const source = ((y + shiftY) % side) * side + ((x + shiftX) % side);
            total += weight * values[source];
            squares += weight * weight;
          }
        result[y * side + x] = total / Math.sqrt(squares);
      }
    return result;
  };

  // Todas las alturas igual de a menudo, como el papel generado: así la
  // profundidad del grafito es la parte del papel que toca.
  const equalize = (values) => {
    const order = Array.from(values.keys()).sort(
      (a, b) => values[a] - values[b]
    );
    const result = new Uint8ClampedArray(values.length);
    order.forEach((index, rank) => {
      result[index] = Math.floor((rank / values.length) * 256);
    });
    return result;
  };

  const encodeWebp = async (heights) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(side, side);
    heights.forEach((height, i) => {
      image.data.set([height, height, height, 255], i * 4);
    });
    ctx.putImageData(image, 0, 0);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality)
    );
    const url = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
    return url.split(",")[1];
  };

  const heights = equalize(
    makeSeamless(removeLowFrequencies(await readCrop()))
  );
  return encodeWebp(heights);
};

const preparePaper = async (name, sourcePath) => {
  const paper = PAPERS[name];
  if (!paper) {
    throw new Error(
      `Papel desconocido: ${name}. Hay: ${Object.keys(PAPERS).join(", ")}.`
    );
  }
  const dataUrl = `data:${imageType(sourcePath)};base64,${readFileSync(sourcePath).toString("base64")}`;
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage();
    const webp = await page.evaluate(processPaperInPage, {
      dataUrl,
      crop: paper.crop,
      side: PAPER_SIDE,
      radius: LOW_FREQUENCY_RADIUS,
      quality: WEBP_QUALITY,
    });
    const bytes = Buffer.from(webp, "base64");
    mkdirSync(dirname(paper.output), { recursive: true });
    writeFileSync(paper.output, bytes);
    console.log(`${paper.output}: ${(bytes.length / 1024).toFixed(1)} kB`);
  } finally {
    await browser.close();
  }
};

const [name, sourcePath] = process.argv.slice(2);
if (!name || !sourcePath) {
  console.error(
    "Uso: node scripts/prepare-paper.js <papel> <relieve.png|.jpg>"
  );
  process.exit(1);
}
await preparePaper(name, sourcePath);
