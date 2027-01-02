import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "../../components/ui/Tooltip";
import { createAudioClip } from "../../editor/model/audioClip";
import {
  createInitialState,
  editorStore,
} from "../../editor/store/editorStore";
import { selectMusicCard } from "../../editor/store/selectors";
import {
  createFakeVideo,
  createFakeVideoSource,
  mockObjectUrls,
  type FakeVideo,
} from "../../test/video";
import { MusicCardPanel } from "../audio";
import PlayerControls from "./components/PlayerControls/PlayerControls";
import PlayerTimeline from "./components/PlayerTimeline/PlayerTimeline";
import { HOLD_MS } from "./constants/timeline";
import VolumeControl from "./components/VolumeControl/VolumeControl";
import {
  selectStrip,
  watchSelectedStrip,
  type StripName,
} from "./stores/selectedStripStore";
import { handlePlayerTap } from "./utils/handlePlayerTap";
import { togglePlayback } from "./utils/playback";

const state = () => editorStore.getState();

let stopWatching: () => void;

beforeEach(() => {
  mockObjectUrls();
  stopWatching = watchSelectedStrip();
  editorStore.setState(createInitialState());
});

afterEach(() => {
  stopWatching();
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

describe("PlayerTimeline", () => {
  /** Con este ancho, un video de 10 s mide 60 px por segundo. */
  const WIDTH = 1000;
  const SCALE = 60;
  /** La línea, en el centro. */
  const CENTER = WIDTH / 2;

  /** La línea de tiempo de un video de 10 s, al principio. */
  const renderTimeline = (selected: StripName | null = null) => {
    const source = openVideo();
    selectStrip(selected);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(
      WIDTH
    );
    // jsdom no dibuja.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const { container, unmount } = render(<PlayerTimeline video={source} />, {
      wrapper: TooltipProvider,
    });
    const find = (selector: string) =>
      container.querySelector<HTMLElement>(selector)!;
    return {
      strip: find('[data-strip="video"]'),
      audioStrip: () => find('[data-strip="audio"]'),
      video: source.element as FakeVideo,
      source,
      unmount,
    };
  };
  const slider = (name: string) => screen.getByRole("slider", { name });
  const pointerAt = (clientX: number) => ({ pointerId: 1, button: 0, clientX });

  /**
   * Arrastra `seconds` segundos hacia la derecha, desde la línea. Cada paso
   * tarda `stepMs`: despacio, al soltar no sigue. Devuelve cómo soltar.
   */
  const drag = (target: Element, seconds: number, stepMs = 100) => {
    // jsdom no captura el puntero.
    target.setPointerCapture = vi.fn();
    let timeStamp = 0;
    const fire = (
      type: "pointerDown" | "pointerMove" | "pointerUp",
      x: number
    ) => {
      const event = createEvent[type](target, pointerAt(x));
      timeStamp += stepMs;
      Object.defineProperty(event, "timeStamp", { value: timeStamp });
      fireEvent(target, event);
    };
    const end = CENTER + seconds * SCALE;
    fire("pointerDown", CENTER);
    if (seconds !== 0) {
      fire("pointerMove", (CENTER + end) / 2);
      fire("pointerMove", end);
    }
    return () => fire("pointerUp", end);
  };
  const tap = (target: Element) => drag(target, 0)();
  const clip = () => {
    const { start, length } = state().videoClip!;
    return [start, start + length].map((value) => Number(value.toFixed(3)));
  };

  it("arrastrar las barras recorre el video, en pausa y sin salirse del trozo", () => {
    const { strip, video } = renderTimeline();
    void video.play();
    const release = drag(strip, -4);
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBeCloseTo(4);
    expect(screen.getByText("0:04")).toBeInTheDocument();
    release();
    expect(video.currentTime).toBeCloseTo(4);
    expect(strip).not.toHaveAttribute("data-selected");
    expect(state().videoClip).toBeNull();

    act(() => state().setVideoClip({ start: 1, length: 4, volume: 1 }));
    drag(strip, -5)();
    expect(video.currentTime).toBeCloseTo(5);
    drag(strip, 7)();
    expect(video.currentTime).toBeCloseTo(1);
    // Desde el principio del trozo.
    expect(screen.getByText("0:00")).toBeInTheDocument();
  });

  it("lanzarlas las desliza, y tocarlas las para sin seleccionar ninguna", async () => {
    const { strip, video } = renderTimeline();
    drag(strip, -1, 20)();
    await waitFor(() => expect(video.currentTime).toBeGreaterThan(1.5));
    tap(strip);
    const stoppedAt = video.currentTime;
    expect(strip).not.toHaveAttribute("data-selected");
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(video.currentTime).toBe(stoppedAt);
    expect(stoppedAt).toBeLessThan(10);
  });

  it("la rueda también recorre el video, de arriba abajo o de lado", () => {
    const { strip, video } = renderTimeline();
    // Cancelada: la página no se desplaza.
    expect(fireEvent.wheel(strip, { deltaY: 2 * SCALE })).toBe(false);
    expect(video.currentTime).toBeCloseTo(2);
    fireEvent.wheel(strip, { deltaX: -SCALE, deltaY: 5 });
    expect(video.currentTime).toBeCloseTo(1);
  });

  it("en pausa y sin ninguna barra seleccionada, avisa de que se tocan", () => {
    const { strip, video } = renderTimeline();
    const hint = () => screen.queryByText(/Toca una barra para recortarla/);
    expect(hint()).toBeInTheDocument();
    act(() => void video.play());
    expect(hint()).not.toBeInTheDocument();
    act(() => video.pause());
    expect(hint()).toBeInTheDocument();
    tap(strip);
    expect(hint()).not.toBeInTheDocument();
  });

  it("cerca de la línea, el asa se pega a ella, y se suelta sin saltos", () => {
    const vibrate = vi.fn(() => true);
    // jsdom no lo tiene.
    navigator.vibrate = vibrate;
    const { strip } = renderTimeline("video");
    const line = slider("Momento del video");
    drag(strip, -4)();

    // 3 px después de la línea.
    drag(slider("Final del video"), -6 + 3 / SCALE)();
    expect(clip()).toEqual([0, 4]);
    expect(vibrate).toHaveBeenCalledTimes(1);

    // Desde la línea, el dedo tiene que alejarse un poco para soltarla.
    const release = drag(slider("Final del video"), 4 / SCALE);
    expect(clip()).toEqual([0, 4]);
    expect(line).not.toHaveAttribute("data-dimmed");
    release();
    const releaseFarther = drag(slider("Final del video"), 10 / SCALE);
    expect(clip()).toEqual([0, Number((4 + 8 / SCALE).toFixed(3))]);
    expect(line).toHaveAttribute("data-dimmed");
    releaseFarther();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  describe("acercar y alejar", () => {
    /** Un dedo en las barras, a `x` px de la línea. */
    const finger = (
      type: "pointerDown" | "pointerMove" | "pointerUp",
      target: HTMLElement,
      pointerId: number,
      x: number
    ) => {
      target.setPointerCapture = vi.fn();
      fireEvent[type](target, { ...pointerAt(CENTER + x), pointerId });
    };
    const barWidth = (strip: HTMLElement) => parseFloat(strip.style.width);

    it("pellizcar amplía las barras con la línea en el mismo segundo, sin contar como un toque", async () => {
      const { strip, video } = renderTimeline();
      drag(strip, -4)();
      expect(barWidth(strip)).toBeCloseTo(10 * SCALE);

      finger("pointerDown", strip, 1, -50);
      finger("pointerDown", strip, 2, 50);
      finger("pointerMove", strip, 1, -100);
      finger("pointerMove", strip, 2, 100);
      await waitFor(() => expect(barWidth(strip)).toBeCloseTo(20 * SCALE));
      expect(video.currentTime).toBeCloseTo(4);

      // El dedo que queda no desliza las barras.
      finger("pointerUp", strip, 1, -100);
      finger("pointerMove", strip, 2, 0);
      finger("pointerUp", strip, 2, 0);
      expect(video.currentTime).toBeCloseTo(4);
      expect(barWidth(strip)).toBeCloseTo(20 * SCALE);
      expect(strip).not.toHaveAttribute("data-selected");
    });

    it("sigue ampliado al volver de otra sección", async () => {
      const { strip, source, unmount } = renderTimeline();
      fireEvent.wheel(strip, { deltaY: -150, ctrlKey: true });
      await waitFor(() => expect(barWidth(strip)).toBeGreaterThan(1000));
      const zoomed = barWidth(strip);
      unmount();
      const { container } = render(<PlayerTimeline video={source} />, {
        wrapper: TooltipProvider,
      });
      const bar = container.querySelector<HTMLElement>('[data-strip="video"]')!;
      expect(barWidth(bar)).toBeCloseTo(zoomed);
    });

    it("Ctrl + rueda acerca y aleja hasta sus topes, y el video sigue en marcha", async () => {
      const { strip, video } = renderTimeline();
      void video.play();
      // Cancelada: la página no se amplía.
      expect(fireEvent.wheel(strip, { deltaY: -5000, ctrlKey: true })).toBe(
        false
      );
      await waitFor(() => expect(barWidth(strip)).toBeCloseTo(1600));
      fireEvent.wheel(strip, { deltaY: 5000, ctrlKey: true });
      await waitFor(() => expect(barWidth(strip)).toBeCloseTo(600));
      expect(video.paused).toBe(false);
      expect(video.currentTime).toBe(0);
    });

    it("otro dedo mientras se recorta no amplía", () => {
      const { strip } = renderTimeline("video");
      const release = drag(slider("Inicio del video"), 2);
      finger("pointerDown", strip, 2, 300);
      finger("pointerMove", strip, 2, 400);
      expect(clip()).toEqual([2, 10]);
      release();
      expect(clip()).toEqual([2, 10]);
      expect(barWidth(strip)).toBeCloseTo(8 * SCALE);
    });
  });

  it("las asas cambian el trozo en un solo paso, y el video se queda en el fotograma del borde", async () => {
    const { video } = renderTimeline("video");
    void video.play();
    const release = drag(slider("Inicio del video"), 3);
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBeCloseTo(3);
    expect(screen.getByText("· 7 s")).toBeInTheDocument();
    release();
    expect(clip()).toEqual([3, 10]);
    expect(state().videoPast).toHaveLength(1);
    state().endMerge();

    const releaseEnd = drag(slider("Final del video"), -2);
    expect(video.currentTime).toBeCloseTo(8);
    releaseEnd();
    expect(clip()).toEqual([3, 8]);
    expect(video.currentTime).toBeCloseTo(8);
    // El borde llega a la línea.
    expect(await screen.findByText("0:05")).toBeInTheDocument();
    expect(slider("Momento del video")).toHaveAttribute("aria-valuenow", "8");
    expect(state().videoPast).toHaveLength(2);
  });

  it("con el asa en un lado de la pantalla, las barras siguen hasta su tope", async () => {
    renderTimeline("video");
    // El dedo se para al 11 % del ancho: no hace falta llegar al borde.
    const release = drag(slider("Final del video"), -6.5);
    expect(clip()).toEqual([0, 3.5]);
    await waitFor(() => expect(clip()).toEqual([0, 1]));
    release();
    expect(clip()).toEqual([0, 1]);
  });

  it("un toque selecciona la barra, y otro, o uno fuera, la suelta: el video sigue donde iba", () => {
    const { strip, video } = renderTimeline();
    void video.play();
    expect(strip).not.toHaveAttribute("data-selected");
    expect(screen.getAllByRole("slider")).toHaveLength(1);

    tap(strip);
    expect(strip).toHaveAttribute("data-selected");
    expect(slider("Inicio del video")).toBeInTheDocument();
    tap(strip);
    expect(strip).not.toHaveAttribute("data-selected");

    tap(strip);
    // Tocar un asa no la suelta.
    tap(slider("Final del video"));
    expect(strip).toHaveAttribute("data-selected");
    tap(screen.getByText("/ 0:10"));
    expect(strip).not.toHaveAttribute("data-selected");

    expect(video.currentTime).toBe(0);
    expect(video.paused).toBe(false);
  });

  it("el toque en la tira o en un asa se cancela: en iOS, deslizar desde el borde no cambia de página", () => {
    const { strip } = renderTimeline("video");
    for (const target of [
      strip,
      slider("Inicio del video"),
      slider("Final del video"),
    ]) {
      // `fireEvent` devuelve false si alguien lo canceló.
      expect(fireEvent.touchStart(target)).toBe(false);
    }
  });

  it("con el teclado, Enter selecciona la barra, Escape la suelta y las flechas mueven las asas y la línea", async () => {
    const user = userEvent.setup();
    const { video } = renderTimeline();
    const button = () =>
      screen.getByRole("button", { name: "Recortar el video" });
    act(() => button().focus());
    await user.keyboard("{Enter}");
    expect(slider("Inicio del video")).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(button()).toHaveFocus();
    await user.keyboard("{Enter}{ArrowRight}{PageUp}");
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

  describe("con un audio", () => {
    /** Suena todo el video, desde el segundo 40 de la canción. */
    const addSong = () =>
      act(() =>
        state().setAudio({
          ...createAudioClip({
            file: new File([""], "cancion.mp3"),
            title: "Mi canción",
            artist: null,
            cover: null,
            duration: 200,
          }),
          start: 40,
          length: 10,
        })
      );
    const HINT = "/ 0:10 · Mantén pulsado para elegir otra parte";
    /**
     * Mantiene pulsada la barra del audio y la arrastra esos segundos hacia la
     * derecha. Devuelve cómo soltarla.
     */
    const holdAndDrag = (target: HTMLElement, seconds: number) => {
      vi.useFakeTimers();
      const end = pointerAt(CENTER + seconds * SCALE);
      target.setPointerCapture = vi.fn();
      fireEvent.pointerDown(target, pointerAt(CENTER));
      // El dedo no se queda quieto del todo.
      fireEvent.pointerMove(target, pointerAt(CENTER + 6));
      act(() => vi.advanceTimersByTime(HOLD_MS));
      vi.useRealTimers();
      if (seconds !== 0) fireEvent.pointerMove(target, end);
      return () => fireEvent.pointerUp(target, end);
    };
    /** De qué segundo a qué segundo del trozo suena, y desde cuál del audio. */
    const heard = () => {
      const { startsAt, length, start } = state().audio!;
      return [startsAt, startsAt + length, start].map((value) =>
        Number(value.toFixed(3))
      );
    };

    it("al añadirlo, su barra sale seleccionada; tocar la otra la cambia, sin mover el video", () => {
      const { strip, video, audioStrip } = renderTimeline();
      addSong();
      expect(slider("Inicio del audio")).toBeInTheDocument();
      expect(screen.queryByRole("slider", { name: "Inicio del video" })).toBe(
        null
      );
      expect(screen.getByText(HINT)).toBeInTheDocument();

      tap(strip);
      expect(slider("Inicio del video")).toBeInTheDocument();
      expect(screen.getByText("Mi canción")).toBeInTheDocument();
      expect(video.currentTime).toBe(0);
      tap(audioStrip());
      expect(audioStrip()).toHaveAttribute("data-selected");
      tap(audioStrip());
      expect(audioStrip()).not.toHaveAttribute("data-selected");
      expect(strip).not.toHaveAttribute("data-selected");
      expect(video.currentTime).toBe(0);
    });

    it("al abrir un video que ya lo tiene, no hay ninguna barra seleccionada", () => {
      const { audioStrip } = renderTimeline("video");
      const { photo } = state();
      addSong();
      const { audio } = state();
      act(() => editorStore.setState(createInitialState()));
      act(() => editorStore.setState({ photo, audio, mode: "player" }));
      expect(audioStrip()).toBeInTheDocument();
      expect(audioStrip()).not.toHaveAttribute("data-selected");
      expect(screen.getAllByRole("slider")).toHaveLength(1);
    });

    it("sus asas eligen cuándo suena, y mantenerla pulsada, qué parte: cada gesto, un paso", () => {
      const { video, audioStrip } = renderTimeline();
      addSong();
      drag(slider("Inicio del audio"), 3)();
      expect(heard()).toEqual([3, 10, 43]);
      expect(video.currentTime).toBeCloseTo(3);
      act(() => state().endMerge());

      drag(slider("Final del audio"), -2)();
      expect(heard()).toEqual([3, 8, 43]);
      expect(video.currentTime).toBeCloseTo(8);
      act(() => state().endMerge());

      const releaseSong = holdAndDrag(audioStrip(), -2);
      expect(audioStrip()).toHaveAttribute("data-held");
      expect(screen.getByText(/Audio: 0:45 – 0:50/)).toBeInTheDocument();
      releaseSong();
      expect(audioStrip()).not.toHaveAttribute("data-held");
      expect(heard()).toEqual([3, 8, 45]);
      // La canción pasa por debajo de la línea: el video sigue donde estaba.
      expect(video.currentTime).toBeCloseTo(8);
      // Añadirlo, las dos asas y la onda.
      expect(state().videoPast).toHaveLength(4);
      act(() => state().undoVideo());
      expect(heard()).toEqual([3, 8, 43]);
      expect(state().videoClip).toBeNull();
    });

    it("recortar el principio del video solo lleva su barra detrás: entra en el segundo 0 y desde la misma parte", () => {
      const { strip, video } = renderTimeline();
      addSong();
      const { audio } = state();
      tap(strip);
      drag(slider("Inicio del video"), 3)();
      act(() => state().endMerge());
      expect(clip()).toEqual([3, 10]);
      expect(state().audio).toBe(audio);

      // En la línea de tiempo, su barra empieza donde la del video.
      act(() => selectStrip("audio"));
      expect(slider("Inicio del audio")).toHaveAttribute("aria-valuenow", "3");
      expect(slider("Parte del audio")).toHaveAttribute("aria-valuenow", "40");

      // Sus asas siguen al dedo, con el video ya recortado.
      drag(slider("Inicio del audio"), 2)();
      // Guardado, sigue después del final: por si el video se alarga.
      expect(heard()).toEqual([2, 10, 42]);
      expect(slider("Final del audio")).toHaveAttribute("aria-valuenow", "10");
      expect(video.currentTime).toBeCloseTo(5);
    });

    it("sin mantenerla pulsada, arrastrar su barra recorre el video", () => {
      const { video, audioStrip } = renderTimeline();
      addSong();
      drag(audioStrip(), -4)();
      expect(video.currentTime).toBeCloseTo(4);
      expect(heard()).toEqual([0, 10, 40]);
    });

    it("mantenerla pulsada la selecciona, y soltarla sin moverla no cuenta como un toque", () => {
      const { audioStrip } = renderTimeline();
      addSong();
      act(() => selectStrip(null));
      const release = holdAndDrag(audioStrip(), 0);
      expect(audioStrip()).toHaveAttribute("data-selected");
      release();
      expect(audioStrip()).toHaveAttribute("data-selected");
      expect(heard()).toEqual([0, 10, 40]);
      expect(state().videoPast).toHaveLength(1);
    });

    it("uno más corto que el video cambia de momento", () => {
      const { audioStrip } = renderTimeline();
      addSong();
      act(() => {
        const { audio } = state();
        state().setAudio({ ...audio!, duration: 4, start: 0, length: 4 });
      });
      expect(
        screen.getByText("/ 0:10 · Mantén pulsado para moverlo")
      ).toBeInTheDocument();
      holdAndDrag(audioStrip(), 3)();
      expect(heard()).toEqual([3, 7, 0]);
    });

    it("el disco abre la tarjeta de la canción, que se pone sin salir de Reproductor", async () => {
      const user = userEvent.setup();
      renderTimeline();
      render(
        <>
          <PlayerControls />
          <MusicCardPanel />
        </>,
        { wrapper: TooltipProvider }
      );
      const disc = { name: "Tarjeta de la canción" };
      expect(screen.queryByRole("button", disc)).toBe(null);
      addSong();
      await user.click(screen.getByRole("button", disc));
      const panel = screen.getByRole("dialog", disc);
      // Solo la tarjeta: el trozo y el volumen están en Reproductor.
      expect(within(panel).queryAllByRole("slider")).toHaveLength(0);

      await user.click(within(panel).getByRole("radio", { name: "Vinilo" }));
      await waitFor(() =>
        expect(selectMusicCard(state())).toMatchObject({ style: "vinyl" })
      );
      expect(state().mode).toBe("player");

      act(() => state().setAudio(null));
      expect(state().isEditingAudio).toBe(false);
    });

    it("la papelera lo quita, y deshacer lo devuelve", async () => {
      const user = userEvent.setup();
      renderTimeline();
      render(<PlayerControls />, { wrapper: TooltipProvider });
      expect(screen.queryByRole("button", { name: "Quitar audio" })).toBe(null);
      addSong();
      await user.click(screen.getByRole("button", { name: "Quitar audio" }));
      expect(state().audio).toBeNull();
      expect(screen.getAllByRole("slider")).toHaveLength(1);
      await user.click(screen.getByRole("button", { name: "Deshacer" }));
      expect(state().audio?.title).toBe("Mi canción");
      expect(slider("Inicio del audio")).toBeInTheDocument();
    });
  });
});

describe("VolumeControl", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("abre su slider, que cambia el volumen; tocar el lienzo lo cierra sin reproducir", async () => {
    vi.stubGlobal("AudioEncoder", class {});
    const user = userEvent.setup();
    const source = openVideo();
    render(<VolumeControl />, { wrapper: TooltipProvider });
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

  it("con un audio, abre los dos volúmenes: cada uno cambia el suyo", async () => {
    vi.stubGlobal("AudioEncoder", class {});
    const user = userEvent.setup();
    openVideo();
    state().setAudio(
      createAudioClip({
        file: new File([""], "cancion.mp3"),
        title: "Mi canción",
        artist: null,
        cover: null,
        duration: 200,
      })
    );
    render(<VolumeControl />, { wrapper: TooltipProvider });
    await user.click(screen.getByRole("button", { name: /^Volumen: / }));
    act(() =>
      screen.getByRole("slider", { name: "Volumen del audio" }).focus()
    );
    await user.keyboard("{PageDown}{PageDown}");
    expect(state().audio?.volume).toBe(0.8);
    expect(state().videoClip).toBeNull();
    act(() => state().endMerge());
    act(() =>
      screen.getByRole("slider", { name: "Volumen del video" }).focus()
    );
    await user.keyboard("{Home}");
    expect(state().videoClip?.volume).toBe(0);
    expect(state().audio?.volume).toBe(0.8);
    expect(
      screen.getByRole("button", { name: "Volumen: video 0 %, audio 80 %" })
    ).toHaveAttribute("aria-expanded", "true");
    // Añadirlo y los dos volúmenes.
    expect(state().videoPast).toHaveLength(3);

    act(() => state().setAudio(null));
    expect(
      screen.getByRole("button", { name: "Volumen: 0 %" })
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("si el navegador no sabe codificar el sonido, solo lo quita y lo devuelve", async () => {
    const user = userEvent.setup();
    openVideo();
    render(<VolumeControl />, { wrapper: TooltipProvider });
    await user.click(screen.getByRole("button", { name: "Silenciar" }));
    expect(state().videoClip?.volume).toBe(0);
    await user.click(screen.getByRole("button", { name: "Activar el sonido" }));
    expect(state().videoClip).toBeNull();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });
});
