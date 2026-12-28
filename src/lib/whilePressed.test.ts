import { afterEach, describe, expect, it, vi } from "vitest";
import { whilePressed } from "./whilePressed";

/** Un evento de puntero (jsdom no los tiene todos). */
const fire = (
  target: EventTarget,
  type: "pointerdown" | "pointerup",
  pointerId: number,
  isPrimary = true
) =>
  target.dispatchEvent(
    Object.assign(new Event(type, { bubbles: true }), { pointerId, isPrimary })
  );

const setUp = () => {
  document.body.innerHTML = "<div><textarea></textarea></div>";
  const area = document.querySelector("div") as HTMLElement;
  const onRelease = vi.fn();
  const onPress = vi.fn(() => onRelease);
  const stop = whilePressed(area, onPress);
  return { area, onPress, onRelease, stop };
};

afterEach(() => void (document.body.innerHTML = ""));

describe("whilePressed", () => {
  it("dos dedos a la vez cuentan como una vez, hasta soltar el último", () => {
    const { area, onPress, onRelease, stop } = setUp();
    fire(area, "pointerdown", 1);
    fire(area, "pointerdown", 2, false);
    fire(window, "pointerup", 1);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRelease).not.toHaveBeenCalled();
    fire(window, "pointerup", 2);
    expect(onRelease).toHaveBeenCalledTimes(1);
    stop();
  });

  it("apretar un campo de texto no cuenta: Safari puede no avisar de que se soltó", () => {
    const { area, onPress, stop } = setUp();
    fire(area.querySelector("textarea")!, "pointerdown", 1);
    expect(onPress).not.toHaveBeenCalled();
    stop();
  });

  it("si nunca llega el aviso de soltar, el siguiente toque lo arregla", () => {
    const { area, onPress, onRelease, stop } = setUp();
    fire(area, "pointerdown", 1);
    fire(area, "pointerdown", 2);
    fire(window, "pointerup", 2);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onRelease).toHaveBeenCalledTimes(1);
    stop();
  });
});
