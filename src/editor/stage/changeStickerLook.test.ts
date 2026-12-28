import { beforeEach, describe, expect, it } from "vitest";
import {
  PHOTO_FRAME_DESIGNS,
  photoFrameBox,
} from "../elements/photoFrame/drawPhotoFrame";
import { timeDateBox } from "../elements/timeDate/drawTimeDate";
import type { EditorElement, TimeElement } from "../model/types";
import { createInitialState, editorStore } from "../store/editorStore";
import { changeStickerLook } from "./changeStickerLook";
import { stickerCenter } from "./editTimeDate";

const state = () => editorStore.getState();
const element = <T extends EditorElement["whatTask"]>(whatTask: T) =>
  state().log.find((entry) => entry.whatTask === whatTask) as Extract<
    EditorElement,
    { whatTask: T }
  >;

beforeEach(() => {
  editorStore.setState(createInitialState());
  state().newDocument({ width: 1000, height: 2000 });
});

describe("changeStickerLook", () => {
  it("la hora recorre sus 8 diseños sin mover su centro y vuelve al primero; cada uno se puede deshacer", () => {
    state().addTime({
      x: 100,
      y: 200,
      scale: 2,
      design: "big",
      color: 1,
      hour: 21,
      minute: 5,
      isTwelveHour: false,
    });
    state().editElement(element("time").id, { rotation: 30 });
    const centerOf = (time: TimeElement) =>
      stickerCenter(time, timeDateBox(time));
    const before = centerOf(element("time"));
    const seen = new Set<string>();
    for (let tap = 0; tap < 8; tap++) {
      changeStickerLook(element("time"));
      seen.add(element("time").design);
      expect(centerOf(element("time")).x).toBeCloseTo(before.x);
      expect(centerOf(element("time")).y).toBeCloseTo(before.y);
    }
    expect(seen.size).toBe(8);
    expect(element("time")).toMatchObject({ design: "big", color: 1 });
    state().undo();
    expect(element("time").design).toBe("pixel");
  });

  it("la fecha y el clima pasan al siguiente diseño", () => {
    state().addDate({
      x: 100,
      y: 200,
      scale: 2,
      design: "label",
      color: 0,
      year: 2026,
      month: 12,
      day: 26,
    });
    state().addWeather({ center: { x: 500, y: 900 }, scale: 1, unit: "C" });
    changeStickerLook(element("date"));
    changeStickerLook(element("weather"));
    expect(element("date").design).toBe("calendar");
    expect(element("weather").design).toBe("partlyCloudy");
  });

  it("una foto con marco recorre sus 12 marcos sin mover su centro y conserva el resto", () => {
    state().addPhotoFrames([
      {
        x: 100,
        y: 200,
        scale: 2,
        src: "blob:foto",
        crop: { x: 0.5, y: 0.4, zoom: 1 },
        design: "polaroid",
        color: 1,
        photoDate: null,
      },
    ]);
    state().editElement(element("photoFrame").id, {
      rotation: 30,
      title: "Toby",
    });
    const start = element("photoFrame");
    const center = stickerCenter(start, photoFrameBox(start.design));
    const seen: string[] = [];
    for (let tap = 0; tap < PHOTO_FRAME_DESIGNS.length; tap++) {
      changeStickerLook(element("photoFrame"));
      const frame = element("photoFrame");
      seen.push(frame.design);
      const moved = stickerCenter(frame, photoFrameBox(frame.design));
      expect(moved.x).toBeCloseTo(center.x);
      expect(moved.y).toBeCloseTo(center.y);
    }
    expect(new Set(seen).size).toBe(12);
    expect(element("photoFrame")).toMatchObject({
      design: "polaroid",
      color: 1,
      title: "Toby",
    });
  });

  it("la notificación solo alterna Claro y Oscuro", () => {
    state().addNotification();
    const before = element("notification");
    changeStickerLook(before);
    expect(element("notification")).toEqual({ ...before, theme: "dark" });
    changeStickerLook(element("notification"));
    expect(element("notification")).toEqual(before);
  });
});
