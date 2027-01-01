import { describe, expect, it } from "vitest";
import { createFakeVideo } from "../test/video";
import { seekVideo, seekVideoNow } from "./seekVideo";

describe("seekVideo", () => {
  it("salta al momento pedido", () => {
    const video = createFakeVideo();
    seekVideo(video, 4);
    expect(video.currentTime).toBe(4);
  });

  it("mientras el video está saltando, espera y solo pide el último destino", () => {
    const video = createFakeVideo();
    video.seeking = true;
    seekVideo(video, 3);
    seekVideo(video, 7);
    expect(video.currentTime).toBe(0);

    video.seeking = false;
    video.dispatchEvent(new Event("seeked"));
    expect(video.currentTime).toBe(7);
  });

  it("seekVideoNow no espera, y lo que esperaba ya no se pide", () => {
    const video = createFakeVideo();
    video.seeking = true;
    seekVideo(video, 3);
    video.seeking = false;
    seekVideoNow(video, 5);
    video.dispatchEvent(new Event("seeked"));
    expect(video.currentTime).toBe(5);
  });
});
