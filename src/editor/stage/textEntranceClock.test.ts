import { afterEach, describe, expect, it } from "vitest";
import type { TextAnimation } from "../model/types";
import { editorStore } from "../store/editorStore";
import {
  drawWithCompleteTexts,
  isTextEntrancePlaying,
  paintedTextEntranceSeconds,
  playTextEntrance,
  stopTextEntrance,
} from "./textEntranceClock";

const POP: TextAnimation = {
  isEnabled: true,
  id: "pop",
  speed: "normal",
  unit: null,
  maxSeconds: 4,
};

const addText = (animation?: TextAnimation) =>
  editorStore.getState().addText({ x: 0, y: 0 }, 20, { animation });

describe("textEntranceClock", () => {
  afterEach(() =>
    editorStore.getState().newDocument({ width: 10, height: 10 })
  );

  it("un texto entra desde el segundo 0, y al terminar está entero", () => {
    const id = addText(POP);
    playTextEntrance(id);
    expect(paintedTextEntranceSeconds()).toBe(0);
    stopTextEntrance(id);
    expect(paintedTextEntranceSeconds()).toBe(Infinity);
  });

  it("en una miniatura, un texto que está entrando sale entero", () => {
    const id = addText(POP);
    playTextEntrance(id);
    expect(drawWithCompleteTexts(paintedTextEntranceSeconds)).toBe(Infinity);
    expect(paintedTextEntranceSeconds()).toBeLessThan(1);
    stopTextEntrance(id);
  });

  it("un texto sin animación, o con ella quitada, no entra", () => {
    playTextEntrance(addText());
    expect(isTextEntrancePlaying()).toBe(false);
    playTextEntrance(addText({ ...POP, isEnabled: false }));
    expect(isTextEntrancePlaying()).toBe(false);
  });
});
