import { describe, expect, it } from "vitest";
import { PEAK_SECONDS, createPeakMeter, loudestStart } from "./peaks";

const SAMPLE_RATE = 1000;

/** `seconds` de un tono constante de amplitud `level`. */
const tone = (seconds: number, level: number) =>
  new Float32Array(seconds * SAMPLE_RATE).fill(level);

describe("createPeakMeter", () => {
  it("da el volumen medio de cada medio segundo, con el más fuerte a 1", () => {
    const meter = createPeakMeter(2);
    meter.add([tone(1, 0.2)], 0, SAMPLE_RATE);
    meter.add([tone(1, 0.8)], 1, SAMPLE_RATE);
    expect(Array.from(meter.peaks())).toEqual([0.25, 0.25, 1, 1]);
  });

  it("reparte un trozo que cruza el borde de un tramo", () => {
    const meter = createPeakMeter(1);
    // De 0,25 a 0,75 s: la mitad en cada tramo.
    meter.add([tone(0.5, 0.5)], 0.25, SAMPLE_RATE);
    expect(Array.from(meter.peaks())).toEqual([1, 1]);
  });

  it("mezcla los canales y deja a 0 lo que aún no se decodificó", () => {
    const meter = createPeakMeter(1.5);
    meter.add([tone(0.5, 0.6), tone(0.5, 0)], 0, SAMPLE_RATE);
    expect(Array.from(meter.peaks())).toEqual([1, 0, 0]);
  });
});

describe("loudestStart", () => {
  /** Una onda de 60 s, floja salvo de `from` a `to`. */
  const song = (from: number, to: number) =>
    Float32Array.from({ length: 60 / PEAK_SECONDS }, (_, index) =>
      index * PEAK_SECONDS >= from && index * PEAK_SECONDS < to ? 1 : 0.1
    );

  it("empieza donde el trozo recoge más volumen", () => {
    expect(loudestStart(song(30, 45), 15, 60)).toBe(30);
  });

  it("con todo igual, el primero", () => {
    expect(loudestStart(song(0, 0), 15, 60)).toBe(0);
  });

  it("no pasa del último inicio posible", () => {
    expect(loudestStart(song(55, 60), 15, 60)).toBe(45);
  });

  it("un audio más corto que el trozo empieza en el 0", () => {
    expect(loudestStart(new Float32Array(20), 15, 10)).toBe(0);
  });
});
