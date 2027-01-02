import { describe, expect, it } from "vitest";
import { createAudioClip } from "../model/audioClip";
import { musicCardTrack } from "./musicCardClock";

/** Suena del segundo 2 al 12 del trozo, desde el 30 de la canción. */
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

describe("musicCardTrack", () => {
  it("en una foto o un lienzo, recorre el trozo una y otra vez", () => {
    const { secondsAt } = musicCardTrack(audio, null);
    expect([0, 4, 13].map(secondsAt)).toEqual([0, 4, 3]);
  });

  it("en un video, avanza mientras suena, y antes y después se queda quieta", () => {
    const track = musicCardTrack(audio, { start: 0, length: 20, volume: 1 });
    expect([0, 2, 5, 12, 18].map(track.secondsAt)).toEqual([0, 0, 3, 10, 10]);
  });

  it("en un video recortado, muestra solo el trozo que se oye", () => {
    // Entra en el mismo momento, y se calla donde acaba el video.
    const track = musicCardTrack(audio, { start: 5, length: 6, volume: 1 });
    expect(track.audio).toMatchObject({ start: 30, length: 4 });
    expect([0, 2, 3, 6].map(track.secondsAt)).toEqual([0, 0, 1, 4]);
  });
});
