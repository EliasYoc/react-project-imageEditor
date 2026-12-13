import { describe, expect, it } from "vitest";
import type { MeshBlob, MeshGradient } from "../../model/types";
import { createRandom } from "../brushes/random";
import {
  GAUSSIAN_BLUR,
  MAX_BLOBS,
  MIN_BLOBS,
  addBlob,
  blobProfile,
  blobWeight,
  moveBlob,
  profileExponent,
  removeBlob,
  shuffleBlobs,
} from "./mesh";
import { STILL_MOTION } from "./meshMotion";

const blob = (id: string, x: number, y: number): MeshBlob => ({
  id,
  color: { r: 0, g: 128, b: 86, a: 1 },
  center: { x, y },
  size: 0.2,
  intensity: 0.9,
  speed: 0.5,
  travel: 0.5,
});

const mesh = (...blobs: MeshBlob[]): MeshGradient => ({
  base: { r: 0, g: 36, b: 27, a: 1 },
  blobs,
  blur: GAUSSIAN_BLUR,
  grain: 0,
  motion: STILL_MOTION,
});

describe("caída de una mancha", () => {
  it("con el difuminado de los presets es la campana de Gauss del ejemplo (σ = 0,6 · r)", () => {
    const r = 0.3;
    const sigma = 0.6 * r;
    // El tamaño es donde la campana queda a la mitad.
    const size = sigma * Math.sqrt(2 * Math.LN2);
    const exponent = profileExponent(GAUSSIAN_BLUR);
    for (const distance of [0, 0.05, 0.1, 0.2, 0.4]) {
      expect(blobWeight(0.9, distance / size, exponent)).toBeCloseTo(
        0.9 * Math.exp(-(distance ** 2) / (2 * sigma ** 2)),
        6
      );
    }
  });

  it("a un tamaño de distancia queda a la mitad, con cualquier difuminado", () => {
    for (const blur of [0, 0.3, GAUSSIAN_BLUR, 1]) {
      expect(blobWeight(0.8, 1, profileExponent(blur))).toBeCloseTo(0.4, 6);
    }
    // De borde definido a colas largas, sin llegar al pico de p = 1.
    expect(profileExponent(0)).toBeCloseTo(10, 6);
    expect(profileExponent(1)).toBeCloseTo(1.5, 6);
    // Más difuminado: más opacidad lejos del centro y menos cerca del borde.
    expect(blobWeight(1, 1.5, profileExponent(1))).toBeGreaterThan(
      blobWeight(1, 1.5, profileExponent(0))
    );
  });

  it("las paradas bajan del centro hacia fuera y la última es transparente", () => {
    for (const blur of [0, GAUSSIAN_BLUR, 1]) {
      const profile = blobProfile(blob("a", 0.5, 0.5), blur);
      expect(profile).not.toBeNull();
      const alphas = profile!.stops.map((stop) => stop.alpha);
      expect(alphas[0]).toBeCloseTo(0.9, 4);
      expect(alphas.at(-1)).toBe(0);
      alphas.slice(1).forEach((alpha, index) => {
        expect(alpha).toBeLessThanOrEqual(alphas[index]);
      });
      // Llega más allá de su tamaño: hasta donde deja de verse.
      expect(profile!.radius).toBeGreaterThan(0.2);
    }
  });

  it("una mancha sin intensidad no se pinta", () => {
    expect(blobProfile({ ...blob("a", 0, 0), intensity: 0 }, 0.5)).toBeNull();
  });
});

describe("operaciones con las manchas", () => {
  it(`como máximo ${MAX_BLOBS} y como mínimo ${MIN_BLOBS}`, () => {
    let current = mesh(blob("a", 0.5, 0.5));
    for (let index = 0; index < 10; index++) {
      current = addBlob(current, current.blobs[0], `n${index}`);
    }
    expect(current.blobs).toHaveLength(MAX_BLOBS);
    // Cada una en un sitio distinto.
    const spots = new Set(
      current.blobs.map((b) => `${b.center.x},${b.center.y}`)
    );
    expect(spots.size).toBe(MAX_BLOBS);

    for (const { id } of [...current.blobs]) current = removeBlob(current, id);
    expect(current.blobs).toHaveLength(MIN_BLOBS);
  });

  it("añadir copia la mancha modelo en el hueco más libre", () => {
    const model = { ...blob("a", 0.1, 0.1), size: 0.33 };
    const next = addBlob(mesh(model), model, "b");
    const added = next.blobs[1];
    expect(added).toMatchObject({ id: "b", size: 0.33, color: model.color });
    // La esquina opuesta a la única mancha.
    expect(added.center.x).toBeCloseTo(0.9);
    expect(added.center.y).toBeCloseTo(0.9);
  });

  it("mover cambia el orden de las manchas; a un sitio fuera de la lista no cambia nada", () => {
    const start = mesh(blob("a", 0, 0), blob("b", 0, 0), blob("c", 0, 0));
    const ids = (moved: MeshGradient) => moved.blobs.map(({ id }) => id);
    expect(ids(moveBlob(start, 2, 0))).toEqual(["c", "a", "b"]);
    expect(ids(moveBlob(start, 0, 1))).toEqual(["b", "a", "c"]);
    expect(moveBlob(start, 0, -1)).toBe(start);
    expect(moveBlob(start, 2, 3)).toBe(start);
    expect(moveBlob(start, 1, 1)).toBe(start);
  });

  it("mezclar cambia solo los centros, dentro del documento", () => {
    const before = mesh(blob("a", 0.5, 0.5), blob("b", 0.5, 0.5));
    const after = shuffleBlobs(before, createRandom(1));
    after.blobs.forEach((shuffled, index) => {
      const { center } = shuffled;
      expect(shuffled).toEqual({ ...before.blobs[index], center });
      for (const value of [center.x, center.y]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    });
    expect(after.blobs[0].center).not.toEqual(after.blobs[1].center);
  });
});
