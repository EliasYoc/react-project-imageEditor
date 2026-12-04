import { createCanvas, get2dContext } from "../../../lib/canvas";
import { rgbaToCss } from "../../model/color";
import type { MeshGradient, Size } from "../../model/types";
import { paintGrain } from "./grain";
import { blobProfile } from "./mesh";

/**
 * Lado mayor, en píxeles, al que se pintan las manchas antes de ampliarlas.
 * Son suaves, así que ampliadas se ven igual. Con el canvas en la CPU, 7
 * manchas a 1080 × 1920 tardan unos 100 ms; a 512 px de lado, unos 10.
 */
const MESH_MAX_SIDE = 512;

/** Búfer donde se pintan las manchas pequeñas; se reutiliza. */
let smallCanvas: HTMLCanvasElement | null = null;

/**
 * El color base y, encima, cada mancha como un degradado radial de su color
 * con la opacidad de su caída. Pintar un color con opacidad w encima es
 * mezclarlo con lo de debajo en proporción w: las manchas se funden entre sí.
 */
const paintBlobs = (
  ctx: CanvasRenderingContext2D,
  mesh: MeshGradient,
  { width, height }: Size
) => {
  ctx.fillStyle = rgbaToCss(mesh.base);
  ctx.fillRect(0, 0, width, height);
  const longSide = Math.max(width, height);
  for (const blob of mesh.blobs) {
    const profile = blobProfile(blob, mesh.blur);
    if (!profile) continue;
    const cx = blob.center.x * width;
    const cy = blob.center.y * height;
    const radius = profile.radius * longSide;
    const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    for (const { offset, alpha } of profile.stops) {
      radial.addColorStop(offset, rgbaToCss({ ...blob.color, a: alpha }));
    }
    ctx.fillStyle = radial;
    // Solo el cuadrado de la mancha: fuera de él no se ve.
    const left = Math.max(0, cx - radius);
    const top = Math.max(0, cy - radius);
    const right = Math.min(width, cx + radius);
    const bottom = Math.min(height, cy + radius);
    if (right > left && bottom > top) {
      ctx.fillRect(left, top, right - left, bottom - top);
    }
  }
};

/** Pinta las manchas en el búfer pequeño y lo amplía a `size`. */
const paintBlobsScaled = (
  ctx: CanvasRenderingContext2D,
  mesh: MeshGradient,
  size: Size,
  scale: number
) => {
  const small = {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  };
  if (
    smallCanvas?.width !== small.width ||
    smallCanvas.height !== small.height
  ) {
    smallCanvas = createCanvas(small);
  }
  const smallCtx = get2dContext(smallCanvas);
  smallCtx.clearRect(0, 0, small.width, small.height);
  paintBlobs(smallCtx, mesh, small);
  ctx.drawImage(smallCanvas, 0, 0, size.width, size.height);
};

/**
 * Pinta un degradado de manchas que ocupa `size`. Todo va en proporción del
 * documento: el lienzo y la exportación a otra resolución se ven igual.
 */
export const paintMesh = (
  ctx: CanvasRenderingContext2D,
  mesh: MeshGradient,
  size: Size
) => {
  const scale = MESH_MAX_SIDE / Math.max(size.width, size.height);
  if (scale < 1) paintBlobsScaled(ctx, mesh, size, scale);
  else paintBlobs(ctx, mesh, size);
  if (mesh.grain > 0) paintGrain(ctx, mesh.grain, size);
};
