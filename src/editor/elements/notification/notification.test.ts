import type { ToastLayout } from "../../../lib/canvasToast/toastLayout";
import { createNotificationElement } from "../../model/factories";
import { notificationNodeConfig } from "../nodeConfig";
import { notificationPlacement } from "./notificationPlacement";

const docSize = { width: 1000, height: 2000 };
const layoutOfHeight = (height: number): ToastLayout => ({
  anchor: "top-center",
  width: 250,
  height,
  title: "Hola",
  loadingText: "",
  titleStart: 37,
  titlePillWidth: 80,
  loadingPillWidth: 40,
  lines: [],
  bodyHeight: height - 34,
});

describe("notificationPlacement", () => {
  it("se pega a un 4 % del borde, por el lado de la cápsula", () => {
    // 250 unidades × 2 = 500 px de ancho; el margen, el 4 % de 1000.
    expect(notificationPlacement("top-left", docSize, 2)).toEqual({
      x: 40,
      y: 40,
      rotation: 0,
    });
    expect(notificationPlacement("bottom-right", docSize, 2)).toEqual({
      x: 460,
      y: 1960,
      rotation: 0,
    });
    expect(notificationPlacement("top-center", docSize, 2).x).toBe(250);
  });
});

describe("notificationNodeConfig", () => {
  const element = createNotificationElement({
    id: "a",
    zIndex: 1,
    previous: null,
    canvasSize: docSize,
  });

  it("su origen es el borde de la cápsula: si la caja crece, la cápsula no se mueve", () => {
    const top = notificationNodeConfig(element, layoutOfHeight(90));
    expect(top.offsetY).toBe(0);

    const bottom = { ...element, anchor: "bottom-center" as const };
    expect(notificationNodeConfig(bottom, layoutOfHeight(90)).offsetY).toBe(90);
    expect(notificationNodeConfig(bottom, layoutOfHeight(120)).offsetY).toBe(
      120
    );
    // La posición del nodo es la del elemento: no cambia con el alto.
    expect(notificationNodeConfig(bottom, layoutOfHeight(120))).toMatchObject({
      x: element.x,
      y: element.y,
    });
  });
});
