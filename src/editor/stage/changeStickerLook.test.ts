import { beforeEach, describe, expect, it } from "vitest";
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

  it("la notificación solo alterna Claro y Oscuro", () => {
    state().addNotification();
    const before = element("notification");
    changeStickerLook(before);
    expect(element("notification")).toEqual({ ...before, theme: "dark" });
    changeStickerLook(element("notification"));
    expect(element("notification")).toEqual(before);
  });
});
