import type { PixelRect } from "../webgl/tiles";
import type { BrushStroke } from "./brushStroke";
import { MIN_SPACING, type Dab } from "./dabEngine";
import { tipSizeScale } from "./grainTip";
import { unionRect } from "./pixelRect";
import type { GrainPreset } from "./presets";
import { pressureFactor } from "./pressure";

/**
 * Lado de los trozos en que se pinta un trazo de grano, en píxeles del
 * destino. El canvas de WebGL tiene este tamaño: copiar de él cuesta poco
 * también en los móviles que pasan sus píxeles por la CPU.
 */
export const GRAIN_TILE_SIDE = 256;

/**
 * Números de cada sello en los datos para la GPU: x, y, radio, giro, tinta,
 * profundidad y pigmento.
 */
export const DAB_FLOATS = 7;

/**
 * Radio mínimo con que se pinta un sello, en píxeles del destino: uno más
 * pequeño podría no tocar ningún centro de píxel y desaparecer.
 */
const MIN_RADIUS = 1;

/** Escala y desplazamiento de un contexto 2D (sin giro). */
export type ScaleTranslate = Pick<DOMMatrix, "a" | "d" | "e" | "f">;

/** Un sello listo para la GPU, en píxeles del destino. */
export interface DeviceDab {
  x: number;
  y: number;
  /** Radio con que se pinta (nunca menos de `MIN_RADIUS`). */
  radius: number;
  /** Giro de la punta, en radianes. */
  angle: number;
  /** Tinta que deja donde la punta está llena. */
  amount: number;
  /** Parte del papel a la que llega (0–1); no cuenta si no lo toca. */
  depth: number;
  /** Pigmento que lleva (0–1): solo cuenta en la acuarela. */
  pigment: number;
}

/**
 * Parte de una pasada que deja un sello: la que le toca por el espaciado (que
 * tiene un mínimo en píxeles, `MIN_SPACING`). El primero, donde se posa la
 * punta, puede dejar más, para que un toque sin arrastrar se vea:
 *
 * - El de la acuarela moja siempre `landingWater`: es su mancha del inicio.
 * - Con `hasSolidTap` pone lo que falta para una pasada, que es menos según
 *   avanza el trazo (`travelled`, en píxeles del documento): un trazo largo
 *   empieza igual de oscuro que sigue.
 */
const shareOfPass = (dab: Dab, preset: GrainPreset, travelled: number) => {
  const spacing = Math.max(preset.spacing, MIN_SPACING / dab.size);
  if (!dab.isFirst) return spacing;
  if (preset.watercolor) return preset.watercolor.landingWater;
  return preset.hasSolidTap
    ? Math.max(spacing, 1 - travelled / dab.size)
    : spacing;
};

/**
 * Pasa un sello del documento al destino (con la transformación de este,
 * sin giro). `travelled` es lo que mide el trazo hasta ahora: solo cuenta en
 * el primero.
 *
 * - La tinta se reparte entre los sellos (`shareOfPass`): una pasada deja
 *   `flow`, sea cual sea el espaciado.
 * - Un sello de menos de `MIN_RADIUS` se pinta de ese radio con menos tinta:
 *   deja lo mismo.
 * - Con una punta irregular, el sello se pinta algo más grande
 *   (`tipSizeScale`): su forma mide, de media, lo que el disco.
 * - El pigmento de la acuarela sale de la presión; el grafito no lo usa.
 */
export const toDeviceDab = (
  dab: Dab,
  stroke: Pick<BrushStroke, "hasPressure">,
  preset: GrainPreset,
  { a, d, e, f }: ScaleTranslate,
  travelled = 0
): DeviceDab => {
  const radius = (dab.size / 2) * a * tipSizeScale(preset.tip);
  const drawnRadius = Math.max(radius, MIN_RADIUS);
  const shrink = radius / drawnRadius;
  return {
    x: a * dab.x + e,
    y: d * dab.y + f,
    radius: drawnRadius,
    angle: dab.angle + (preset.followsStroke ? dab.heading : 0),
    amount: dab.alpha * shareOfPass(dab, preset, travelled) * shrink * shrink,
    depth: preset.paper
      ? pressureFactor(
          dab.pressure,
          preset.paper.depthPressure,
          stroke.hasPressure
        )
      : 1,
    pigment: preset.watercolor
      ? pressureFactor(
          dab.pressure,
          preset.watercolor.pigmentPressure,
          stroke.hasPressure
        )
      : 1,
  };
};

/** Un trozo del destino con los sellos que lo tocan. */
export interface GrainTile {
  column: number;
  row: number;
  /** Los sellos, `DAB_FLOATS` números cada uno, en el orden del trazo. */
  dabs: Float32Array;
  count: number;
  /** Lo que cambió desde la última vez que se pintó; null si nada. */
  changed: PixelRect | null;
}

/** Lo que hay que volver a pintar de un trozo. */
export interface GrainChange {
  tile: GrainTile;
  rect: PixelRect;
}

/** Escribe un sello en el sitio `index` de un trozo. */
const writeDab = (tile: GrainTile, dab: DeviceDab, index: number) => {
  const start = index * DAB_FLOATS;
  if (start + DAB_FLOATS > tile.dabs.length) {
    const grown = new Float32Array(tile.dabs.length * 2);
    grown.set(tile.dabs);
    tile.dabs = grown;
  }
  tile.dabs.set(
    [dab.x, dab.y, dab.radius, dab.angle, dab.amount, dab.depth, dab.pigment],
    start
  );
};

/** Sellos que caben al principio en un trozo (crece al doble si hacen falta más). */
const INITIAL_TILE_DABS = 64;

/**
 * Los sellos de un trazo repartidos por los trozos del destino que toca cada
 * uno (de `GRAIN_TILE_SIDE` de lado, desde la esquina). Cada trozo sabe qué
 * parte suya cambió: el trazo en curso solo vuelve a pintar eso, con todos
 * los sellos que tiene el trozo (la tinta se suma: el resultado es el mismo
 * que pintándolo de una vez).
 */
export const createGrainGrid = (bounds: { width: number; height: number }) => {
  const tiles = new Map<number, GrainTile>();
  const changedTiles = new Set<GrainTile>();
  /** El final provisional del trazo: los últimos sellos de cada trozo. */
  let ending: readonly DeviceDab[] = [];

  const tileAt = (column: number, row: number) => {
    const key = row * 65536 + column;
    let tile = tiles.get(key);
    if (!tile) {
      tile = {
        column,
        row,
        dabs: new Float32Array(INITIAL_TILE_DABS * DAB_FLOATS),
        count: 0,
        changed: null,
      };
      tiles.set(key, tile);
    }
    return tile;
  };

  /** Recorre los trozos que toca un sello y apunta en ellos que cambian ahí. */
  const changeTiles = (dab: DeviceDab, change: (tile: GrainTile) => void) => {
    // Un píxel de margen por el suavizado de la punta.
    const reach = dab.radius + 1;
    const left = Math.max(0, Math.floor(dab.x - reach));
    const top = Math.max(0, Math.floor(dab.y - reach));
    const right = Math.min(bounds.width, Math.ceil(dab.x + reach));
    const bottom = Math.min(bounds.height, Math.ceil(dab.y + reach));
    if (left >= right || top >= bottom) return;
    const side = GRAIN_TILE_SIDE;
    for (let row = Math.floor(top / side); row * side < bottom; row++) {
      for (
        let column = Math.floor(left / side);
        column * side < right;
        column++
      ) {
        const tile = tileAt(column, row);
        change(tile);
        const x = Math.max(left, column * side);
        const y = Math.max(top, row * side);
        tile.changed = unionRect(tile.changed, {
          x,
          y,
          width: Math.min(right, (column + 1) * side) - x,
          height: Math.min(bottom, (row + 1) * side) - y,
        });
        changedTiles.add(tile);
      }
    }
  };

  const append = (dab: DeviceDab) =>
    changeTiles(dab, (tile) => {
      writeDab(tile, dab, tile.count);
      tile.count++;
    });

  const removeEnding = () => {
    for (const dab of ending) changeTiles(dab, (tile) => tile.count--);
    ending = [];
  };

  return {
    /** Añade un sello al trazo, en el sitio de su final provisional. */
    add(dab: DeviceDab) {
      removeEnding();
      append(dab);
    },

    /** Cambia el final provisional del trazo por el que forman `dabs`. */
    replaceEnding(dabs: readonly DeviceDab[]) {
      removeEnding();
      dabs.forEach(append);
      ending = dabs;
    },

    /**
     * Cambia el primer sello que se añadió: es también el primero de cada
     * trozo que toca. Tiene que seguir en el mismo sitio y medir lo mismo.
     */
    replaceFirst(dab: DeviceDab) {
      changeTiles(dab, (tile) => writeDab(tile, dab, 0));
    },

    /** Los trozos que cambiaron, con lo que cambió en cada uno; quedan como pintados. */
    takeChanges() {
      const changes: GrainChange[] = [];
      for (const tile of changedTiles) {
        if (tile.changed) changes.push({ tile, rect: tile.changed });
        tile.changed = null;
      }
      changedTiles.clear();
      return changes;
    },
  };
};

export type GrainGrid = ReturnType<typeof createGrainGrid>;
