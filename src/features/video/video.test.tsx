import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "../../components/ui/Tooltip";
import {
  createInitialState,
  editorStore,
} from "../../editor/store/editorStore";
import {
  createFakeVideo,
  createFakeVideoSource,
  mockObjectUrls,
  type FakeVideo,
} from "../../test/video";
import VideoTrimmer from "./components/VideoTrimmer/VideoTrimmer";
import VolumeControl from "./components/VolumeControl/VolumeControl";
import { handlePlayerTap } from "./utils/handlePlayerTap";
import { togglePlayback } from "./utils/playback";

const state = () => editorStore.getState();

beforeEach(() => {
  mockObjectUrls();
  editorStore.setState(createInitialState());
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** Abre un video en la sección Reproductor. */
const openVideo = (duration = 10) => {
  const source = createFakeVideoSource({ duration });
  state().loadPhoto({ ...state().photo, video: source, size: SIZE });
  state().setMode("player");
  return source;
};
const SIZE = { width: 640, height: 360 };

describe("togglePlayback", () => {
  it("reproduce si está parado y pausa si está en marcha", () => {
    const video = createFakeVideo();
    togglePlayback(video);
    expect(video.paused).toBe(false);
    togglePlayback(video);
    expect(video.paused).toBe(true);
  });

  it("al final del trozo, lo reproduce desde su principio", () => {
    const { element } = openVideo();
    state().setVideoClip({ start: 2, length: 3, volume: 1 });
    element.currentTime = 5;
    togglePlayback(element);
    expect(element.currentTime).toBe(2);
    expect(element.paused).toBe(false);
  });
});

describe("VideoTrimmer", () => {
  const HANDLE = 14;

  /**
   * La tira de un video de 10 s, con 100 px por segundo: el segundo `s` está
   * en `at(s)`.
   */
  const renderTrimmer = () => {
    const source = openVideo();
    const { container } = render(<VideoTrimmer video={source} />);
    const strip = container.querySelector<HTMLElement>("[style]")!;
    vi.spyOn(strip, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 1000 + 2 * HANDLE, 48)
    );
    return { strip, video: source.element as FakeVideo };
  };
  const at = (seconds: number) => HANDLE + seconds * 100;
  const slider = (name: string) => screen.getByRole("slider", { name });
  const drag = (target: Element, from: number, to: number) => {
    // jsdom no captura el puntero.
    target.setPointerCapture = vi.fn();
    const pointer = (seconds: number) => ({
      pointerId: 1,
      button: 0,
      clientX: at(seconds),
    });
    fireEvent.pointerDown(target, pointer(from));
    fireEvent.pointerMove(target, pointer((from + to) / 2));
    fireEvent.pointerMove(target, pointer(to));
    return () => fireEvent.pointerUp(target, pointer(to));
  };
  const clip = () => {
    const { start, length } = state().videoClip!;
    return [start, start + length].map((value) => Number(value.toFixed(3)));
  };

  it("las asas cambian el trozo en un solo paso, y se ve el fotograma del borde", () => {
    const { video } = renderTrimmer();
    void video.play();
    const release = drag(slider("Inicio del video"), 0, 3);
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBeCloseTo(3);
    release();
    expect(clip()).toEqual([3, 10]);
    expect(state().videoPast).toHaveLength(1);
    state().endMerge();

    const releaseEnd = drag(slider("Final del video"), 10, 8);
    expect(video.currentTime).toBeCloseTo(8);
    releaseEnd();
    expect(clip()).toEqual([3, 8]);
    // Al soltar, vuelve al principio del trozo.
    expect(video.currentTime).toBeCloseTo(3);
    expect(screen.getByText("· 5 s")).toBeInTheDocument();
    expect(state().videoPast).toHaveLength(2);
  });

  it("arrastrar la tira mueve la línea o, si el video está recortado, el trozo", () => {
    const { strip, video } = renderTrimmer();
    void video.play();
    const release = drag(strip, 4, 6);
    expect(screen.getByText("0:06")).toBeInTheDocument();
    release();
    expect(video.currentTime).toBeCloseTo(6);
    // Estaba en marcha: sigue.
    expect(video.paused).toBe(false);
    expect(state().videoClip).toBeNull();

    act(() => state().setVideoClip({ start: 1, length: 4, volume: 1 }));
    drag(strip, 4, 6)();
    expect(clip()).toEqual([3, 7]);
    expect(video.paused).toBe(true);
  });

  it("un toque lleva el video a ese momento, sin salirse del trozo ni pausarlo", () => {
    const { strip, video } = renderTrimmer();
    act(() => state().setVideoClip({ start: 2, length: 4, volume: 1 }));
    void video.play();
    drag(strip, 5, 5)();
    expect(video.currentTime).toBeCloseTo(5);
    drag(strip, 9, 9)();
    expect(video.currentTime).toBeCloseTo(6);
    expect(video.paused).toBe(false);
    expect(clip()).toEqual([2, 6]);
  });

  it("el toque en la tira o en un asa se cancela: en iOS, deslizar desde el borde no cambia de página", () => {
    const { strip } = renderTrimmer();
    for (const target of [
      strip,
      slider("Inicio del video"),
      slider("Final del video"),
    ]) {
      // `fireEvent` devuelve false si alguien lo canceló.
      expect(fireEvent.touchStart(target)).toBe(false);
    }
  });

  it("con el teclado, las flechas mueven las asas y la línea", async () => {
    const user = userEvent.setup();
    const { video } = renderTrimmer();
    act(() => slider("Inicio del video").focus());
    await user.keyboard("{ArrowRight}{PageUp}");
    expect(clip()).toEqual([1.1, 10]);
    act(() => slider("Final del video").focus());
    await user.keyboard("{Home}");
    // Lo más corto: 1 s.
    expect(clip()).toEqual([1.1, 2.1]);

    act(() => slider("Momento del video").focus());
    await user.keyboard("{Home}");
    expect(video.currentTime).toBeCloseTo(1.1);
    await user.keyboard("{End}");
    expect(video.currentTime).toBeCloseTo(2.1);
  });
});

describe("VolumeControl", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("abre su slider, que cambia el volumen; tocar el lienzo lo cierra sin reproducir", async () => {
    vi.stubGlobal("AudioEncoder", class {});
    const user = userEvent.setup();
    const source = openVideo();
    render(<VolumeControl video={source} />, { wrapper: TooltipProvider });
    const button = screen.getByRole("button", { name: "Volumen: 100 %" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");

    act(() => screen.getByRole("slider", { name: "Volumen" }).focus());
    await user.keyboard("{PageDown}");
    expect(state().videoClip).toEqual({ start: 0, length: 10, volume: 0.9 });
    expect(button).toHaveAccessibleName("Volumen: 90 %");

    act(handlePlayerTap);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(source.element.paused).toBe(true);
    act(handlePlayerTap);
    expect(source.element.paused).toBe(false);
  });

  it("si el navegador no sabe codificar el sonido, solo lo quita y lo devuelve", async () => {
    const user = userEvent.setup();
    render(<VolumeControl video={openVideo()} />, { wrapper: TooltipProvider });
    await user.click(screen.getByRole("button", { name: "Silenciar" }));
    expect(state().videoClip?.volume).toBe(0);
    await user.click(screen.getByRole("button", { name: "Activar el sonido" }));
    expect(state().videoClip).toBeNull();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });
});
