import { createCanvas, get2dContext } from "../../../lib/canvas";
import type { StrokePoint } from "../../model/types";
import type { BrushStroke } from "./brushStroke";
import { createDabState, planDabs } from "./dabEngine";
import { getCoverageTable } from "./grainCoverage";
import {
  TILE_SIZE,
  createFalloff,
  fillTilePixels,
  forEachTile,
  stampInTile,
  tileKey,
  toDeviceDabs,
  unionRect,
  type DeviceDab,
  type PixelRect,
} from "./grainStamp";
import { createGrainReader } from "./paperGrain";
import type { GrainPreset } from "./presets";

/** La caída del borde de cada dureza, calculada una vez. */
const falloffs = new Map<number, Float32Array>();

const getFalloff = (hardness: number) => {
  let falloff = falloffs.get(hardness);
  if (!falloff) {
    falloff = createFalloff(hardness);
    falloffs.set(hardness, falloff);
  }
  return falloff;
};

/**
 * Lo que el trazo necesita para pasar sus teselas a color en un destino.
 * `grainSize` es el tamaño de un grano del papel en píxeles del documento.
 */
const createPainting = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: GrainPreset,
  grainSize = 1
) => {
  const transform = ctx.getTransform();
  const coverage = getCoverageTable(preset.fill);
  const readGrain = createGrainReader({
    a: transform.a * grainSize,
    d: transform.d * grainSize,
    e: transform.e,
    f: transform.f,
  });
  return {
    transform,
    bounds: { width: ctx.canvas.width, height: ctx.canvas.height },
    falloff: getFalloff(preset.hardness),
    toPixels: (
      pixels: Uint8ClampedArray,
      intensity: Uint8Array,
      column: number,
      row: number,
      rect: PixelRect
    ) =>
      fillTilePixels(
        pixels,
        intensity,
        column,
        row,
        rect,
        stroke.color,
        coverage,
        readGrain
      ),
  };
};

/** Canvas de una tesela, con sus píxeles: se reutiliza de un trazo a otro. */
let tileSurface: {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  pixels: ImageData;
} | null = null;

const getTileSurface = () => {
  if (!tileSurface) {
    const canvas = createCanvas({ width: TILE_SIZE, height: TILE_SIZE });
    const ctx = get2dContext(canvas);
    tileSurface = {
      canvas,
      ctx,
      pixels: ctx.createImageData(TILE_SIZE, TILE_SIZE),
    };
  }
  return tileSurface;
};

interface TileDabs {
  column: number;
  row: number;
  dabs: DeviceDab[];
}

/** Los sellos repartidos por las teselas que toca cada uno. */
const groupByTile = (
  dabs: readonly DeviceDab[],
  bounds: { width: number; height: number }
) => {
  const tiles = new Map<number, TileDabs>();
  for (const dab of dabs) {
    forEachTile(dab, bounds, (column, row) => {
      const key = tileKey(column, row);
      const tile = tiles.get(key);
      if (tile) tile.dabs.push(dab);
      else tiles.set(key, { column, row, dabs: [dab] });
    });
  }
  return tiles.values();
};

/**
 * Pinta un trazo de grano entero en `ctx`, con la transformación de `ctx`
 * (la escala de la exportación, la densidad de la pantalla en las vistas
 * previas…) y con su opacidad y su modo de fusión.
 *
 * Va tesela a tesela: estampa los sellos que la tocan, la pasa a color y la
 * dibuja. Así la memoria no crece con la resolución de la exportación.
 */
export const renderGrainStroke = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: GrainPreset,
  { last, grainSize }: { last: boolean; grainSize?: number }
) => {
  const dabs = planDabs(
    stroke,
    preset,
    createDabState(stroke),
    stroke.points,
    last
  );
  if (!dabs.length) return;
  const painting = createPainting(ctx, stroke, preset, grainSize);
  const surface = getTileSurface();
  const intensity = new Uint8Array(TILE_SIZE * TILE_SIZE);

  ctx.save();
  // Las teselas ya están en píxeles del destino.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const { column, row, dabs: tileDabs } of groupByTile(
    toDeviceDabs(dabs, painting.transform),
    painting.bounds
  )) {
    intensity.fill(0);
    let changed: PixelRect | null = null;
    for (const dab of tileDabs) {
      const rect = stampInTile(
        intensity,
        column,
        row,
        dab,
        painting.falloff,
        painting.bounds
      );
      if (rect) changed = unionRect(changed, rect);
    }
    if (!changed) continue;
    const { x, y, width, height } = changed;
    painting.toPixels(surface.pixels.data, intensity, column, row, changed);
    surface.ctx.putImageData(surface.pixels, 0, 0, x, y, width, height);
    ctx.drawImage(
      surface.canvas,
      x,
      y,
      width,
      height,
      column * TILE_SIZE + x,
      row * TILE_SIZE + y,
      width,
      height
    );
  }
  ctx.restore();
};

interface LiveTile {
  column: number;
  row: number;
  intensity: Uint8Array;
}

/**
 * Trazo de grano en curso: guarda la intensidad de las teselas que va
 * tocando y, con cada tanda de sellos, vuelve a pasar a color solo la parte
 * que cambió (`putImageData`: el canvas del trazo en curso solo tiene este
 * trazo). Queda idéntico a pintarlo de una vez al soltar (`renderGrainStroke`).
 */
export const createGrainLiveRenderer = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: GrainPreset
) => {
  const state = createDabState(stroke);
  const painting = createPainting(ctx, stroke, preset);
  const tiles = new Map<number, LiveTile>();
  const pixels = ctx.createImageData(TILE_SIZE, TILE_SIZE);

  const tileAt = (column: number, row: number) => {
    const key = tileKey(column, row);
    let tile = tiles.get(key);
    if (!tile) {
      tile = { column, row, intensity: new Uint8Array(TILE_SIZE * TILE_SIZE) };
      tiles.set(key, tile);
    }
    return tile;
  };

  return {
    update(_allPoints: StrokePoint[], newPoints: readonly StrokePoint[]) {
      const dabs = planDabs(stroke, preset, state, newPoints, false);
      const changed = new Map<LiveTile, PixelRect>();
      for (const dab of toDeviceDabs(dabs, painting.transform)) {
        forEachTile(dab, painting.bounds, (column, row) => {
          const tile = tileAt(column, row);
          const rect = stampInTile(
            tile.intensity,
            column,
            row,
            dab,
            painting.falloff,
            painting.bounds
          );
          if (rect)
            changed.set(tile, unionRect(changed.get(tile) ?? null, rect));
        });
      }
      for (const [tile, rect] of changed) {
        painting.toPixels(
          pixels.data,
          tile.intensity,
          tile.column,
          tile.row,
          rect
        );
        ctx.putImageData(
          pixels,
          tile.column * TILE_SIZE,
          tile.row * TILE_SIZE,
          rect.x,
          rect.y,
          rect.width,
          rect.height
        );
      }
    },
  };
};
