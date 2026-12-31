import { describe, expect, it } from "vitest";
import { lastNotificationEnd } from "../../../editor/elements/notification/notificationTimeline";
import { createNotificationElement } from "../../../editor/model/factories";
import { contentVideoSeconds } from "./contentVideoSeconds";

const notification = createNotificationElement({
  id: "aviso",
  zIndex: 1,
  previous: null,
  canvasSize: { width: 1080, height: 1080 },
});
const notificationEnd = lastNotificationEnd([notification]);

describe("contentVideoSeconds", () => {
  it("con notificaciones, dura hasta que termina la última o hasta 1 s después de entrar los textos", () => {
    const withEntrance = (entranceEnd: number) =>
      contentVideoSeconds({
        audio: null,
        notifications: [notification],
        entranceEnd,
      });
    expect(withEntrance(0)).toBe(notificationEnd);
    expect(withEntrance(notificationEnd - 2)).toBe(notificationEnd);
    expect(withEntrance(notificationEnd + 3)).toBe(notificationEnd + 4);
  });

  it("con textos animados y nada más, se elige al exportar", () => {
    const seconds = contentVideoSeconds({
      audio: null,
      notifications: [],
      entranceEnd: 2,
    });
    expect(seconds).toBeNull();
  });
});
