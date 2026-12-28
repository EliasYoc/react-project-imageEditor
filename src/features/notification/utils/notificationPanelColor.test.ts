import { describe, expect, it } from "vitest";
import { createNotificationElement } from "../../../editor/model/factories";
import type { NotificationElement } from "../../../editor/model/types";
import { TOAST_KIND_TONES } from "../../../lib/canvasToast/toastColors";
import { notificationPanelColor } from "./notificationPanelColor";

const colorOf = (patch: Partial<NotificationElement>) =>
  notificationPanelColor({
    ...createNotificationElement({
      id: "a",
      zIndex: 1,
      previous: null,
      canvasSize: { width: 1080, height: 1080 },
    }),
    ...patch,
  });

describe("notificationPanelColor", () => {
  it("«Ninguno» lleva el color elegido solo con «Color de fondo»; sin él, su gris", () => {
    const pink = { kind: "none", tone: 2 } as const;
    const [gray, , chosen] = TOAST_KIND_TONES.none;
    expect(colorOf({ ...pink, hasColorBackground: true })).toEqual(chosen.dark);
    expect(colorOf({ ...pink, hasColorBackground: false })).toEqual(gray.dark);
  });

  it("los demás tipos llevan siempre el suyo: también va en el icono", () => {
    expect(
      colorOf({ kind: "error", tone: 2, hasColorBackground: false })
    ).toEqual(TOAST_KIND_TONES.error[2].dark);
  });
});
