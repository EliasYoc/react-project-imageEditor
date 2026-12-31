import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeVideoSource, mockObjectUrls } from "../../test/video";
import { isTextElement, type TextAnimation } from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectElements } from "../store/selectors";
import { pauseAnimations } from "./animationClock";
import { playDocumentPreview, stopCanvasPreview } from "./playbackClock";
import { useEditorEntrance } from "./textEditor/editorEntranceStore";
import {
  drawWithCompleteTexts,
  endTextEntrances,
  enteringTextCount,
  followTextEntrance,
  leaveTextEntrance,
  paintedEntranceSeconds,
  playTextEntrance,
} from "./textEntranceClock";

// Todas las entradas duran 2 s: medirlas necesita un canvas.
vi.mock("../elements/textAnimation/entranceEnd", () => ({
  textEntranceEnd: () => 2,
  lastEntranceEnd: (elements: readonly unknown[]) => (elements.length ? 2 : 0),
}));

const POP: TextAnimation = {
  isEnabled: true,
  id: "pop",
  speed: "normal",
  unit: null,
  maxSeconds: 4,
  hasGrowingBox: false,
};

const addText = (animation?: TextAnimation) => {
  const id = editorStore.getState().addText({ x: 0, y: 0 }, 20, { animation });
  const text = selectElements(editorStore.getState()).find(
    (element) => element.id === id
  );
  if (!isTextElement(text)) throw new Error("El texto no está");
  return text;
};

/** Pasa un fotograma: todos los textos miran por dónde van y se pintan. */
const showFrame = (texts: ReturnType<typeof addText>[]) =>
  texts.map((text) => {
    followTextEntrance(text);
    return paintedEntranceSeconds(text.id);
  });

beforeEach(() => {
  vi.useFakeTimers();
  editorStore.getState().newDocument({ width: 10, height: 10 });
  editorStore.getState().setMode("text");
});

afterEach(() => {
  stopCanvasPreview();
  for (const { id } of selectElements(editorStore.getState())) {
    leaveTextEntrance(id);
  }
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("textEntranceClock", () => {
  it("el tiempo cuenta desde que se pinta el primer fotograma, y al terminar el texto está entero", () => {
    const text = addText(POP);
    playTextEntrance(text.id);
    // Preparar un texto largo tarda: hasta que se pinta, no pasa el tiempo.
    vi.advanceTimersByTime(500);
    expect(showFrame([text])).toEqual([0]);
    vi.advanceTimersByTime(1000);
    const [seconds] = showFrame([text]);
    expect(seconds).toBeGreaterThan(0.9);
    expect(seconds).toBeLessThanOrEqual(1);
    vi.advanceTimersByTime(1100);
    expect(showFrame([text])).toEqual([Infinity]);
    expect(enteringTextCount()).toBe(0);
  });

  it("al elegir una animación solo entra ese texto; con ▶, todos los que tienen una", () => {
    const [chosen, other, plain] = [addText(POP), addText(POP), addText()];
    playTextEntrance(chosen.id);
    expect(showFrame([chosen, other])).toEqual([0, Infinity]);
    playDocumentPreview();
    expect(showFrame([chosen, other])).toEqual([0, 0]);
    playTextEntrance(plain.id);
    expect(enteringTextCount()).toBe(2);
  });

  it("mientras se escribe, el texto entra en su editor y no en el lienzo, que está en pausa", () => {
    const text = addText(POP);
    editorStore.getState().startTextEditing(text.id);
    const resume = pauseAnimations();
    const isPlayingInEditor = () =>
      renderHook(useEditorEntrance).result.current.isPlaying;

    playTextEntrance(text.id);
    expect(isPlayingInEditor()).toBe(true);
    expect(showFrame([text])).toEqual([Infinity]);

    editorStore.getState().editElement(text.id, { animation: undefined });
    playTextEntrance(text.id);
    expect(isPlayingInEditor()).toBe(false);
    resume();
  });

  it("en una miniatura, un texto que está entrando sale entero", () => {
    const text = addText(POP);
    playTextEntrance(text.id);
    showFrame([text]);
    expect(drawWithCompleteTexts(() => paintedEntranceSeconds(text.id))).toBe(
      Infinity
    );
    expect(paintedEntranceSeconds(text.id)).toBe(0);
  });

  it("al tocar el lienzo, los textos se ven enteros y ▶ se para", () => {
    const text = addText(POP);
    playDocumentPreview();
    showFrame([text]);
    endTextEntrances();
    expect(showFrame([text])).toEqual([Infinity]);
    playDocumentPreview();
    expect(showFrame([text])).toEqual([0]);
  });

  it("en un video entra al reproducirlo; en pausa, o si se toca el lienzo, está entero hasta que vuelva a empezar", () => {
    mockObjectUrls();
    const video = createFakeVideoSource();
    editorStore.getState().loadPhoto({
      source: null,
      preview: null,
      mimeType: null,
      fileName: "clip",
      file: null,
      video,
      size: { width: 640, height: 360 },
    });
    const text = addText(POP);
    const { element } = video;
    element.currentTime = 0.5;
    expect(showFrame([text])).toEqual([Infinity]);
    void element.play();
    expect(showFrame([text])).toEqual([0.5]);

    endTextEntrances();
    element.currentTime = 0.8;
    expect(showFrame([text])).toEqual([Infinity]);
    element.currentTime = 0.1;
    expect(showFrame([text])).toEqual([0.1]);
    element.pause();
    expect(showFrame([text])).toEqual([Infinity]);
  });
});
