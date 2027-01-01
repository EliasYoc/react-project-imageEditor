import { describe, expect, it } from "vitest";
import { createAudioClip } from "./audioClip";
import {
  audioInVideo,
  fillPastClip,
  fillVideo,
  slideAudio,
  trimAudioEnd,
  trimAudioStart,
} from "./videoAudio";

/** Suena del segundo 2 al 12 del video, desde el 30 de la canción. */
const audio = {
  ...createAudioClip({
    file: new File([""], "cancion.mp3", { type: "audio/mpeg" }),
    title: "cancion",
    artist: null,
    cover: null,
    duration: 200,
  }),
  start: 30,
  length: 10,
  startsAt: 2,
};
const clip = (start: number, end: number) => ({
  start,
  length: end - start,
  volume: 1,
});

describe("fillVideo", () => {
  it("el trozo empieza en el segundo pedido, y la música sigue fuera de él hasta donde llega", () => {
    const placed = fillVideo(audio, 40, {
      clip: clip(5, 9),
      videoDuration: 20,
    });
    expect(placed).toMatchObject({ start: 35, startsAt: 0, length: 20 });
    expect(audioInVideo(placed, clip(5, 9))).toMatchObject({
      start: 40,
      startsAt: 5,
      length: 4,
    });
  });

  it("una nota de voz corta suena entera, desde el principio del trozo", () => {
    const note = { ...audio, duration: 3 };
    expect(
      fillVideo(note, 0, { clip: clip(5, 15), videoDuration: 20 })
    ).toMatchObject({ start: 0, startsAt: 5, length: 3 });
  });
});

describe("audioInVideo", () => {
  it("dentro del trozo del video suena entero", () => {
    expect(audioInVideo(audio, clip(0, 20))).toEqual(audio);
  });

  it("no sale del trozo, y la música sigue en las mismas imágenes", () => {
    expect(audioInVideo(audio, clip(5, 9))).toMatchObject({
      startsAt: 5,
      start: 33,
      length: 4,
    });
    expect(audioInVideo(audio, clip(0, 6))).toMatchObject({
      startsAt: 2,
      start: 30,
      length: 4,
    });
  });

  it("si el trozo se aleja, el audio se pega a su borde más cercano", () => {
    expect(audioInVideo(audio, clip(15, 20))).toMatchObject({
      startsAt: 15,
      start: 39,
      length: 1,
    });
    const late = { ...audio, startsAt: 12 };
    expect(audioInVideo(late, clip(0, 6))).toMatchObject({
      startsAt: 5,
      start: 30,
      length: 1,
    });
  });
});

describe("las asas y la onda del audio", () => {
  const whole = clip(0, 20);
  const window = ({ startsAt, start, length }: typeof audio) =>
    [startsAt, startsAt + length, start].map((value) =>
      Number(value.toFixed(3))
    );

  it("el asa izquierda cambia cuándo entra, con la música en su sitio", () => {
    expect(window(trimAudioStart(audio, whole, 5))).toEqual([5, 12, 33]);
    // Hasta el borde del video, y dejando al menos 1 s.
    expect(window(trimAudioStart(audio, whole, -3))).toEqual([0, 12, 28]);
    expect(window(trimAudioStart(audio, whole, 15))).toEqual([11, 12, 39]);
    // Y sin pasar del principio del archivo.
    expect(window(trimAudioStart({ ...audio, start: 1 }, whole, 0))).toEqual([
      1, 12, 0,
    ]);
  });

  it("el asa derecha cambia cuándo se calla, hasta el final del archivo o del video", () => {
    expect(window(trimAudioEnd(audio, whole, 7))).toEqual([2, 7, 30]);
    expect(window(trimAudioEnd(audio, whole, 50))).toEqual([2, 20, 30]);
    expect(window(trimAudioEnd(audio, whole, 0))).toEqual([2, 3, 30]);
    expect(window(trimAudioEnd({ ...audio, duration: 42 }, whole, 50))).toEqual(
      [2, 14, 30]
    );
  });

  it("arrastrar la onda cambia la parte de la canción; una nota corta cambia de momento", () => {
    expect(window(slideAudio(audio, whole, 4))).toEqual([2, 12, 26]);
    expect(window(slideAudio(audio, whole, 100))).toEqual([2, 12, 0]);
    expect(window(slideAudio(audio, whole, -500))).toEqual([2, 12, 190]);

    const note = { ...audio, duration: 4, start: 0, length: 4 };
    expect(window(slideAudio(note, whole, 5))).toEqual([7, 11, 0]);
    expect(window(slideAudio(note, whole, 50))).toEqual([16, 20, 0]);
    expect(window(slideAudio(note, whole, -50))).toEqual([0, 4, 0]);
  });

  it("lo que se guarda se oye igual con ese trozo; solo sigue por fuera si llega a su borde", () => {
    const range = { clip: clip(5, 9), videoDuration: 20 };
    const filling = audioInVideo(audio, range.clip);
    for (const heard of [
      filling,
      trimAudioStart(filling, range.clip, 7),
      trimAudioEnd(filling, range.clip, 6.5),
      slideAudio(filling, range.clip, 12),
    ]) {
      const stored = fillPastClip(heard, range);
      expect(window(audioInVideo(stored, range.clip))).toEqual(window(heard));
    }
    expect(window(fillPastClip(filling, range))).toEqual([0, 20, 28]);
    const inside = trimAudioEnd(filling, range.clip, 6.5);
    expect(window(fillPastClip(inside, range))).toEqual([0, 6.5, 28]);
  });
});
