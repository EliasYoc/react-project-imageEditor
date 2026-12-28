import { describe, expect, it } from "vitest";
import {
  FADE_IN_SECONDS,
  FADE_OUT_SECONDS,
  MAX_CLIP_SECONDS,
  MIN_CLIP_SECONDS,
  createAudioClip,
  fadesFor,
  moveClip,
  resizeClip,
} from "./audioClip";

const audio = (duration: number) =>
  createAudioClip({
    file: new File([""], "cancion.mp3", { type: "audio/mpeg" }),
    title: "cancion",
    artist: null,
    cover: null,
    duration,
  });

describe("createAudioClip", () => {
  it("empieza con el trozo más largo desde el principio y a todo volumen", () => {
    const clip = audio(222);
    expect(clip.start).toBe(0);
    expect(clip.length).toBe(MAX_CLIP_SECONDS);
    expect(clip.volume).toBe(1);
  });

  it("un audio de menos de 60 s empieza entero", () => {
    expect(audio(8).length).toBe(8);
    expect(audio(28.4).length).toBe(28.4);
  });
});

describe("moveClip", () => {
  it("mueve el trozo sin salirse del audio", () => {
    const clip = audio(222);
    expect(moveClip(clip, 42).start).toBe(42);
    expect(moveClip(clip, -5).start).toBe(0);
    expect(moveClip(clip, 500).start).toBe(222 - MAX_CLIP_SECONDS);
  });

  it("un audio entero no se mueve", () => {
    expect(moveClip(audio(8), 3).start).toBe(0);
  });
});

describe("resizeClip", () => {
  it("cambia la duración entre 15 y 60 s sin mover el inicio", () => {
    const clip = moveClip(audio(222), 42);
    expect(resizeClip(clip, 25)).toMatchObject({ start: 42, length: 25 });
    expect(resizeClip(clip, 10).length).toBe(MIN_CLIP_SECONDS);
    expect(resizeClip(clip, 75).length).toBe(MAX_CLIP_SECONDS);
  });

  it("no pasa del final del audio", () => {
    const clip = moveClip(resizeClip(audio(222), 15), 200);
    expect(resizeClip(clip, 30).length).toBe(22);
  });

  it("un audio corto no cambia", () => {
    const clip = audio(8);
    expect(resizeClip(clip, 20)).toBe(clip);
  });
});

describe("fadesFor", () => {
  it("un trozo que corta el audio se apaga al final", () => {
    expect(fadesFor(audio(222))).toEqual({
      fadeIn: 0,
      fadeOut: FADE_OUT_SECONDS,
    });
  });

  it("un trozo que empieza más tarde lleva un fundido de entrada corto", () => {
    expect(fadesFor(moveClip(audio(222), 42)).fadeIn).toBe(FADE_IN_SECONDS);
  });

  it("un trozo que llega al final del audio acaba como el original", () => {
    const clip = moveClip(audio(222), 300);
    expect(fadesFor(clip)).toEqual({ fadeIn: FADE_IN_SECONDS, fadeOut: 0 });
  });

  it("un audio entero no lleva fundidos", () => {
    expect(fadesFor(audio(8))).toEqual({ fadeIn: 0, fadeOut: 0 });
  });
});
