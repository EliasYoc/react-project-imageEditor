import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createEditorStore } from "./editorStore";
import { endMergeOnRelease } from "./endMergeOnRelease";

let store: ReturnType<typeof createEditorStore>;
let stopListening: () => void;

/** Un cambio de la opacidad del fondo, como el slider «Opacidad». */
const setOpacity = (opacity: number) =>
  store
    .getState()
    .setBackdrop({ ...store.getState().backdrop, opacity }, "opacity");

const opacity = () => store.getState().backdrop.opacity;

beforeEach(() => {
  store = createEditorStore();
  stopListening = endMergeOnRelease(store);
});

afterEach(() => stopListening());

describe("endMergeOnRelease", () => {
  it("dos arrastres seguidos del mismo slider son dos pasos", () => {
    setOpacity(0.8);
    setOpacity(0.5);
    window.dispatchEvent(new Event("pointerup"));
    setOpacity(0.3);
    setOpacity(0.2);

    store.getState().undo();
    expect(opacity()).toBe(0.5);
    store.getState().undo();
    expect(opacity()).toBe(1);
  });

  it("los cambios con el foco en el control son un paso hasta que el foco sale", () => {
    setOpacity(0.9);
    setOpacity(0.8);
    window.dispatchEvent(new FocusEvent("focusout"));
    setOpacity(0.7);

    store.getState().undo();
    expect(opacity()).toBe(0.8);
    store.getState().undo();
    expect(opacity()).toBe(1);
  });

  it("después de dejar de escuchar, los cambios se siguen juntando", () => {
    stopListening();
    setOpacity(0.8);
    window.dispatchEvent(new Event("pointerup"));
    setOpacity(0.5);

    store.getState().undo();
    expect(opacity()).toBe(1);
  });
});
