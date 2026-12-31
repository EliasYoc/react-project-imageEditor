import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioClip } from "../../../editor/model/audioClip";

const CLIP_SECONDS = 20;
const renderAudioWindow = vi.fn(async () => ({ duration: CLIP_SECONDS }));
vi.mock("../../../lib/audio/audioFile", () => ({ renderAudioWindow }));

/** Desde qué segundo se hizo sonar el trozo cada vez. */
let startedFrom: number[];
let context: FakeAudioContext;

/** Un reloj que se mueve a mano, y que se para al suspenderlo. */
class FakeAudioContext {
  state = "suspended";
  currentTime = 0;
  destination = {};
  constructor() {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- el test mueve su reloj
    context = this;
  }
  createGain = () => ({ gain: { value: 1 }, connect: () => {} });
  createBufferSource = () => ({
    connect: () => {},
    disconnect: () => {},
    stop: () => {},
    start: (_when: number, from: number) => void startedFrom.push(from),
  });
  resume = async () => void (this.state = "running");
  suspend = async () => void (this.state = "suspended");
}

const clip = createAudioClip({
  file: new File([""], "cancion.mp3"),
  title: "cancion",
  artist: null,
  cover: null,
  duration: CLIP_SECONDS,
});

/** El módulo recién cargado: guarda un único contexto para toda la app. */
const loadPreview = async () => {
  vi.resetModules();
  return import("./audioPreview");
};

beforeEach(() => {
  startedFrom = [];
  renderAudioWindow.mockClear();
  vi.stubGlobal("AudioContext", FakeAudioContext);
});

describe("escuchar el trozo", () => {
  const play = async () => {
    const preview = await loadPreview();
    preview.togglePreview(clip);
    await vi.waitFor(() => expect(startedFrom).toEqual([0]));
    return preview;
  };

  it("⏸ y ▶ siguen desde el mismo segundo, sin preparar otra vez el trozo", async () => {
    const preview = await play();
    context.currentTime += 7;
    preview.togglePreview(clip);
    // En pausa no suena, pero se sabe dónde se quedó.
    expect(context.state).toBe("suspended");
    expect(preview.previewPosition()).toBeNull();
    expect(preview.previewHead()).toBe(7);

    preview.togglePreview(clip);
    expect(startedFrom).toEqual([0, 7]);
    expect(renderAudioWindow).toHaveBeenCalledOnce();
    context.currentTime += 2;
    expect(preview.previewPosition()).toBe(9);
  });

  it("en la segunda vuelta del bucle, sigue por donde iba esa vuelta", async () => {
    const preview = await play();
    context.currentTime += CLIP_SECONDS + 3;
    preview.togglePreview(clip);
    preview.togglePreview(clip);
    expect(startedFrom).toEqual([0, 3]);
  });

  it("saltar a otro segundo sigue sonando desde ahí; en pausa, espera al ▶", async () => {
    const preview = await play();
    context.currentTime += 7;
    preview.seekPreview(clip, 12);
    expect(startedFrom).toEqual([0, 12]);
    context.currentTime += 2;
    expect(preview.previewPosition()).toBe(14);

    preview.togglePreview(clip);
    preview.seekPreview(clip, 5);
    expect(startedFrom).toEqual([0, 12]);
    expect(preview.previewHead()).toBe(5);
    preview.togglePreview(clip);
    expect(startedFrom).toEqual([0, 12, 5]);
    expect(renderAudioWindow).toHaveBeenCalledOnce();
  });

  it("al cambiar el trozo o cerrar el panel, empieza desde el inicio", async () => {
    const preview = await play();
    context.currentTime += 7;
    preview.togglePreview(clip);
    await preview.playClip(clip);
    expect(startedFrom).toEqual([0, 0]);

    context.currentTime += 7;
    preview.togglePreview(clip);
    preview.stopPreview();
    expect(preview.previewHead()).toBeNull();
    preview.togglePreview(clip);
    await vi.waitFor(() => expect(startedFrom).toEqual([0, 0, 0]));
  });

  it("en pausa, irse a otra pestaña y volver no lo hace sonar", async () => {
    const preview = await play();
    context.currentTime += 7;
    preview.togglePreview(clip);
    window.dispatchEvent(new Event("blur"));
    window.dispatchEvent(new Event("focus"));
    expect(context.state).toBe("suspended");
    expect(preview.previewHead()).toBe(7);
  });
});
