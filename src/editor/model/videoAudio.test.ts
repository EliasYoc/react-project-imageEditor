import { describe, expect, it } from "vitest";
import { createAudioClip } from "./audioClip";
import { audioInVideo, fillVideo } from "./videoAudio";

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
