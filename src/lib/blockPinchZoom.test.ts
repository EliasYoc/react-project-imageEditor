import { afterEach, describe, expect, it } from "vitest";
import { blockPinchZoom } from "./blockPinchZoom";

const wheel = (ctrlKey: boolean) => {
  const event = new WheelEvent("wheel", { ctrlKey, cancelable: true });
  window.dispatchEvent(event);
  return event;
};

const key = (type: "keydown" | "keyup", ctrlKey: boolean) =>
  window.dispatchEvent(new KeyboardEvent(type, { key: "Control", ctrlKey }));

describe("blockPinchZoom", () => {
  let unblock = () => {};
  afterEach(() => unblock());

  it("bloquea el pellizco del trackpad (Ctrl sin la tecla pulsada)", () => {
    unblock = blockPinchZoom();
    expect(wheel(true).defaultPrevented).toBe(true);
  });

  it("deja Ctrl + rueda para el zoom del navegador", () => {
    unblock = blockPinchZoom();
    key("keydown", true);
    expect(wheel(true).defaultPrevented).toBe(false);
    key("keyup", false);
    expect(wheel(true).defaultPrevented).toBe(true);
  });

  it("olvida Ctrl si la ventana pierde el foco", () => {
    unblock = blockPinchZoom();
    key("keydown", true);
    window.dispatchEvent(new Event("blur"));
    expect(wheel(true).defaultPrevented).toBe(true);
  });

  it("no toca la rueda sin Ctrl", () => {
    unblock = blockPinchZoom();
    expect(wheel(false).defaultPrevented).toBe(false);
  });

  it("deja de bloquear al quitarlo", () => {
    blockPinchZoom()();
    expect(wheel(true).defaultPrevented).toBe(false);
  });
});
