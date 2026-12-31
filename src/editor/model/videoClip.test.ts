import { describe, expect, it } from "vitest";
import {
  moveVideoClip,
  playbackStart,
  trimVideoEnd,
  trimVideoStart,
} from "./videoClip";

const clip = { start: 2, length: 5, volume: 0.5 };
const DURATION = 10;

describe("el trozo del video", () => {
  it("se reproduce desde donde estaba o, si terminó, desde su principio", () => {
    expect(playbackStart(clip, 3.5)).toBe(3.5);
    expect(playbackStart(clip, 7)).toBe(2);
    expect(playbackStart(clip, 0)).toBe(2);
  });

  it("mover el inicio no mueve el final, y queda al menos 1 s", () => {
    expect(trimVideoStart(clip, 4)).toEqual({ ...clip, start: 4, length: 3 });
    expect(trimVideoStart(clip, -3)).toEqual({ ...clip, start: 0, length: 7 });
    expect(trimVideoStart(clip, 9)).toEqual({ ...clip, start: 6, length: 1 });
  });

  it("mover el final no mueve el inicio, y queda al menos 1 s", () => {
    expect(trimVideoEnd(clip, 9, DURATION)).toEqual({ ...clip, length: 7 });
    expect(trimVideoEnd(clip, 40, DURATION)).toEqual({ ...clip, length: 8 });
    expect(trimVideoEnd(clip, 0, DURATION)).toEqual({ ...clip, length: 1 });
  });

  it("moverlo entero conserva lo que dura, sin salirse del video", () => {
    expect(moveVideoClip(clip, 4, DURATION).start).toBe(4);
    expect(moveVideoClip(clip, -1, DURATION).start).toBe(0);
    expect(moveVideoClip(clip, 9, DURATION)).toEqual({ ...clip, start: 5 });
  });

  it("un video de menos de 1 s no se recorta", () => {
    const short = { start: 0, length: 0.6, volume: 1 };
    expect(trimVideoStart(short, 0.3)).toEqual(short);
    expect(trimVideoEnd(short, 0.2, 0.6)).toEqual(short);
    expect(moveVideoClip(short, 0.3, 0.6)).toEqual(short);
  });
});
