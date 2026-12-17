import { describe, expect, it } from "vitest";
import type { MeshBlob, MeshGradient, Size } from "../../model/types";
import { GAUSSIAN_BLUR } from "./mesh";
import {
  MIN_BLOB_SPEED,
  MIN_OVERALL_SPEED,
  MIN_TRAVEL,
  STILL_MOTION,
  animatedCenter,
  defaultBlobMotion,
  meshAtTime,
} from "./meshMotion";

const blob = (id: string, index = 0): MeshBlob => ({
  id,
  color: { r: 255, g: 0, b: 0, a: 1 },
  center: { x: 0.5, y: 0.5 },
  size: 0.2,
  intensity: 0.9,
  ...defaultBlobMotion(index),
});

const animated = (...blobs: MeshBlob[]): MeshGradient => ({
  base: { r: 0, g: 0, b: 0, a: 1 },
  blobs,
  blur: GAUSSIAN_BLUR,
  grain: 0,
  motion: { ...STILL_MOTION, isAnimated: true },
});

const WIDE: Size = { width: 1600, height: 900 };

/** Desplazamiento en píxeles desde el centro de la mancha, en cada medio segundo de 10 minutos. */
const pixelOffsets = (subject: MeshBlob, mesh: MeshGradient, size: Size) =>
  Array.from({ length: 1200 }, (_, step) => {
    const center = animatedCenter(subject, mesh.motion, step / 2, size);
    return {
      x: (center.x - subject.center.x) * size.width,
      y: (center.y - subject.center.y) * size.height,
    };
  });

describe("movimiento de las manchas", () => {
  it("quieto, las manchas no se mueven", () => {
    const mesh = { ...animated(blob("a")), motion: STILL_MOTION };
    expect(meshAtTime(mesh, 7, WIDE)).toBe(mesh);
  });

  it("cada mancha gira dentro de su recorrido, igual de ancho que de alto en píxeles", () => {
    const mesh = animated(blob("a"));
    const offsets = pixelOffsets(mesh.blobs[0], mesh, WIDE);
    // Valores por defecto: el recorrido del ejemplo, 0,10 del lado mayor.
    const limit = 0.1 * Math.max(WIDE.width, WIDE.height);
    const widest = Math.max(...offsets.map((offset) => Math.abs(offset.x)));
    const tallest = Math.max(...offsets.map((offset) => Math.abs(offset.y)));
    expect(widest).toBeLessThanOrEqual(limit + 1e-6);
    expect(tallest).toBeLessThanOrEqual(limit + 1e-6);
    expect(widest).toBeGreaterThan(limit * 0.99);
    expect(tallest).toBeGreaterThan(limit * 0.99);
  });

  it("sin velocidad o sin recorrido (de todas o de la mancha) se queda quieta", () => {
    const moving = animated(blob("a"));
    const cases: MeshGradient[] = [
      { ...moving, motion: { ...moving.motion, speed: 0 } },
      { ...moving, blobs: [{ ...moving.blobs[0], speed: 0 }] },
    ];
    for (const mesh of cases) {
      const start = meshAtTime(mesh, 0, WIDE).blobs[0].center;
      expect(meshAtTime(mesh, 30, WIDE).blobs[0].center).toEqual(start);
    }
    for (const mesh of [
      { ...moving, motion: { ...moving.motion, travel: 0 } },
      { ...moving, blobs: [{ ...moving.blobs[0], travel: 0 }] },
    ]) {
      expect(meshAtTime(mesh, 30, WIDE).blobs[0].center).toEqual({
        x: 0.5,
        y: 0.5,
      });
    }
  });

  it("quitar una mancha no cambia dónde están las demás", () => {
    const both = animated(blob("a", 0), blob("b", 1));
    const onlyB = animated(both.blobs[1]);
    expect(meshAtTime(onlyB, 12.5, WIDE).blobs[0].center).toEqual(
      meshAtTime(both, 12.5, WIDE).blobs[1].center
    );
  });

  it("dos manchas iguales con otro id siguen caminos distintos", () => {
    const mesh = animated(blob("a"), blob("b"));
    const [a, b] = meshAtTime(mesh, 3, WIDE).blobs;
    expect(a.center).not.toEqual(b.center);
  });

  it("las manchas de partida no bajan del mínimo de los sliders", () => {
    for (let index = 0; index < 7; index += 1) {
      const { speed, travel } = defaultBlobMotion(index);
      expect(speed).toBeGreaterThanOrEqual(MIN_BLOB_SPEED);
      expect(travel).toBeGreaterThanOrEqual(MIN_TRAVEL);
    }
  });

  it("con todo al mínimo, en los 15 s del video exportado se nota el movimiento", () => {
    const slowest = {
      ...blob("a"),
      speed: MIN_BLOB_SPEED,
      travel: MIN_TRAVEL,
    };
    const mesh: MeshGradient = {
      ...animated(slowest),
      motion: {
        isAnimated: true,
        speed: MIN_OVERALL_SPEED,
        travel: MIN_TRAVEL,
      },
    };
    const videoOffsets = pixelOffsets(slowest, mesh, WIDE).slice(0, 31);
    const distance = videoOffsets
      .slice(1)
      .reduce(
        (total, { x, y }, index) =>
          total +
          Math.hypot(x - videoOffsets[index].x, y - videoOffsets[index].y),
        0
      );
    expect(distance).toBeGreaterThan(0.12 * WIDE.width);
  });
});
