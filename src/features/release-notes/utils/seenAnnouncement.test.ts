import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANNOUNCEMENT } from "../constants/announcement";
import {
  SEEN_STORAGE_KEY,
  hasUnseenAnnouncement,
  saveAnnouncementAsSeen,
} from "./seenAnnouncement";

/** Con un service worker que controla la página: no es la primera visita. */
const mockReturningVisitor = () =>
  vi.stubGlobal("navigator", { serviceWorker: { controller: {} } });

beforeEach(() => localStorage.clear());

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cuándo sale el aviso de novedades", () => {
  it("en la primera visita no sale, ni en la siguiente", () => {
    expect(hasUnseenAnnouncement()).toBe(false);
    mockReturningVisitor();
    expect(hasUnseenAnnouncement()).toBe(false);
  });

  it("sale a quien ya usaba la app desde antes de que hubiera novedades", () => {
    mockReturningVisitor();
    expect(hasUnseenAnnouncement()).toBe(true);
  });

  it("sale con una novedad distinta de la última vista, hasta que se ve", () => {
    localStorage.setItem(SEEN_STORAGE_KEY, "2026-01-01");
    expect(hasUnseenAnnouncement()).toBe(true);
    saveAnnouncementAsSeen();
    expect(hasUnseenAnnouncement()).toBe(false);
    expect(localStorage.getItem(SEEN_STORAGE_KEY)).toBe(ANNOUNCEMENT.date);
  });

  it("con el almacenamiento bloqueado no sale ni falla", () => {
    mockReturningVisitor();
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new DOMException("Bloqueado", "SecurityError");
      },
      setItem: () => {
        throw new DOMException("Bloqueado", "SecurityError");
      },
    });
    expect(hasUnseenAnnouncement()).toBe(false);
    expect(saveAnnouncementAsSeen).not.toThrow();
  });
});
