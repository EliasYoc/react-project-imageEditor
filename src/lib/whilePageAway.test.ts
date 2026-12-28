import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockMediaQueries } from "../test/media";
import { TOUCH_QUERY } from "./isTouchDevice";
import { whilePageAway } from "./whilePageAway";

let isHidden = false;
const setHidden = (value: boolean) => {
  isHidden = value;
  document.dispatchEvent(new Event("visibilitychange"));
};
const blurWindow = () => window.dispatchEvent(new Event("blur"));
const focusWindow = () => window.dispatchEvent(new Event("focus"));

describe("whilePageAway", () => {
  const onReturn = vi.fn();
  const onLeave = vi.fn(() => onReturn);
  let stop: () => void;

  beforeEach(() => {
    isHidden = false;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => isHidden);
    vi.clearAllMocks();
    stop = whilePageAway(onLeave);
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
    mockMediaQueries(() => false);
  });

  it("avisa al enfocar otra ventana y al volver", () => {
    expect(onLeave).not.toHaveBeenCalled();
    blurWindow();
    expect(onLeave).toHaveBeenCalledOnce();
    expect(onReturn).not.toHaveBeenCalled();
    focusWindow();
    expect(onReturn).toHaveBeenCalledOnce();
  });

  it("al cambiar de pestaña avisa una vez, y no vuelve hasta que la página se ve y tiene el foco", () => {
    blurWindow();
    setHidden(true);
    expect(onLeave).toHaveBeenCalledOnce();
    setHidden(false);
    expect(onReturn).not.toHaveBeenCalled();
    focusWindow();
    expect(onReturn).toHaveBeenCalledOnce();
  });

  it("en una pantalla táctil solo cuenta que la página no se vea", () => {
    mockMediaQueries((query) => query === TOUCH_QUERY);
    blurWindow();
    expect(onLeave).not.toHaveBeenCalled();
    setHidden(true);
    expect(onLeave).toHaveBeenCalledOnce();
    setHidden(false);
    expect(onReturn).toHaveBeenCalledOnce();
  });

  it("dejar de escuchar estando fuera cuenta como volver", () => {
    blurWindow();
    stop();
    expect(onReturn).toHaveBeenCalledOnce();
    blurWindow();
    expect(onLeave).toHaveBeenCalledOnce();
  });
});
