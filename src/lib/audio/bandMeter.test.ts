import { describe, expect, it } from "vitest";
import { BAND_COUNT, bandLevelAt } from "./bandLevels";
import { createBandMeter } from "./bandMeter";

const SAMPLE_RATE = 44100;
const SECONDS = 6;

/** Un golpe que se apaga: un tono de `frequency` Hz cada medio segundo. */
const hits = (frequency: number, offset: number) => (time: number) => {
  const since = (time - offset + 0.5) % 0.5;
  return Math.exp(-since * 25) * Math.sin(2 * Math.PI * frequency * since);
};

/** Mide `sound` en trozos sueltos, como llegan del decodificador. */
const levelsOf = (sound: (time: number) => number) => {
  const meter = createBandMeter(SECONDS);
  const chunk = 1024;
  for (let from = 0; from < SECONDS * SAMPLE_RATE; from += chunk) {
    const samples = Float32Array.from({ length: chunk }, (_, index) =>
      sound((from + index) / SAMPLE_RATE)
    );
    meter.add([samples, samples], from / SAMPLE_RATE, SAMPLE_RATE);
  }
  return meter.levels();
};

/** La media de la barra `band` a los `after` segundos de cada golpe. */
const averageAfterHits = (
  levels: Uint8Array,
  band: number,
  offset: number,
  after: number
) => {
  const times = Array.from({ length: 8 }, (_, hit) => 1 + hit / 2 + offset);
  const sum = times.reduce(
    (total, time) => total + bandLevelAt(levels, band, time + after),
    0
  );
  return sum / times.length;
};

describe("createBandMeter", () => {
  // El bombo en cada medio segundo y los platillos entre un bombo y otro.
  const kick = hits(60, 0);
  const hat = hits(9000, 0.25);
  const levels = levelsOf((time) => 0.8 * kick(time) + 0.1 * hat(time));
  const [BASS, TREBLE] = [0, BAND_COUNT - 1];

  it("el bombo levanta la primera barra, que baja antes del siguiente", () => {
    expect(averageAfterHits(levels, BASS, 0, 0.05)).toBeGreaterThan(0.7);
    expect(averageAfterHits(levels, BASS, 0, 0.45)).toBeLessThan(0.3);
  });

  it("los platillos, mucho más flojos, levantan la última en su momento", () => {
    expect(averageAfterHits(levels, TREBLE, 0.25, 0.05)).toBeGreaterThan(0.7);
    expect(averageAfterHits(levels, TREBLE, 0.25, 0.45)).toBeLessThan(0.3);
  });

  it("en silencio, las barras se quedan abajo", () => {
    expect(levelsOf(() => 0).every((level) => level === 0)).toBe(true);
  });
});
