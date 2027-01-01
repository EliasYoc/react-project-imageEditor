import {
  act,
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
  const HANDLE = 14;

  /**
   * La tira de un video de 10 s, con 100 px por segundo: el segundo `s` está
   * en `at(s)`.
   */
  const renderTrimmer = (selected: StripName | null = null) => {
    const source = openVideo();
    selectStrip(selected);
    const { container } = render(<PlayerTimeline video={source} />, {
      wrapper: TooltipProvider,
    });
    const find = (selector: string) =>
      container.querySelector<HTMLElement>(selector)!;
    const strip = find('[data-strip="video"]');
    vi.spyOn(strip.parentElement!, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 1000 + 2 * HANDLE, 48)
    );
    // Debajo de la del audio, cuando la hay.
    vi.spyOn(strip, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, VIDEO_TOP, 1000 + 2 * HANDLE, 48)
    );
    return {
      strip,
      audioStrip: () => find('[data-strip="audio"]'),
      video: source.element as FakeVideo,
    };
  };
  const VIDEO_TOP = 52;
  const at = (seconds: number) => HANDLE + seconds * 100;
  const slider = (name: string) => screen.getByRole("slider", { name });
  const drag = (target: Element, from: number, to: number, clientY = 60) => {
    // jsdom no captura el puntero.
    target.setPointerCapture = vi.fn();
    const pointer = (seconds: number) => ({
      pointerId: 1,
      button: 0,
      clientX: at(seconds),
      clientY,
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
    const { video } = renderTrimmer("video");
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

  it("arrastrar la tira mueve la línea o, seleccionada y con el video recortado, el trozo", () => {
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
    drag(strip, 2, 4)();
    expect(video.currentTime).toBeCloseTo(4);
    expect(clip()).toEqual([1, 5]);
    expect(strip).not.toHaveAttribute("data-selected");

    act(() => selectStrip("video"));
    drag(strip, 4, 6)();
    expect(clip()).toEqual([3, 7]);
    expect(video.paused).toBe(true);
  });

  it("un toque selecciona la barra, y otro, o uno fuera, la suelta: el video sigue donde iba", () => {
    const { strip, video } = renderTrimmer();
    void video.play();
    expect(strip).not.toHaveAttribute("data-selected");
    expect(screen.getAllByRole("slider")).toHaveLength(1);

    drag(strip, 5, 5)();
    expect(strip).toHaveAttribute("data-selected");
    expect(slider("Inicio del video")).toBeInTheDocument();
    drag(strip, 5, 5)();
    expect(strip).not.toHaveAttribute("data-selected");

    // También con la línea encima. Tocar un asa no la suelta.
    drag(slider("Momento del video"), 0, 0)();
    expect(strip).toHaveAttribute("data-selected");
    drag(slider("Final del video"), 10, 10)();
    expect(strip).toHaveAttribute("data-selected");
    drag(screen.getByText("· 10 s"), 5, 5)();
    expect(strip).not.toHaveAttribute("data-selected");

    expect(video.currentTime).toBe(0);
    expect(video.paused).toBe(false);
  });

  it("el toque en la tira o en un asa se cancela: en iOS, deslizar desde el borde no cambia de página", () => {
    const { strip } = renderTrimmer("video");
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
    const { video } = renderTrimmer();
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
    const AUDIO_Y = 20;
    const HINT = "/ 0:10 · Mantén pulsado para elegir otra parte";
    /** Mantiene pulsada la barra del audio y la arrastra. Devuelve cómo soltarla. */
    const holdAndDrag = (target: HTMLElement, from: number, to: number) => {
      vi.useFakeTimers();
      const pointer = (seconds: number) => ({
        pointerId: 1,
        button: 0,
        clientX: at(seconds),
        clientY: AUDIO_Y,
      });
      target.setPointerCapture = vi.fn();
      fireEvent.pointerDown(target, pointer(from));
      // El dedo no se queda quieto del todo.
      fireEvent.pointerMove(target, pointer(from + 0.06));
      act(() => vi.advanceTimersByTime(HOLD_MS));
      vi.useRealTimers();
      if (to !== from) fireEvent.pointerMove(target, pointer(to));
      return () => fireEvent.pointerUp(target, pointer(to));
    };
    /** De qué segundo a qué segundo del video suena, y desde cuál del audio. */
    const heard = () => {
      const { startsAt, length, start } = state().audio!;
      return [startsAt, startsAt + length, start].map((value) =>
        Number(value.toFixed(3))
      );
    };

    it("al añadirlo, su barra sale seleccionada; tocar la otra la cambia, sin mover el video", () => {
      const { strip, video, audioStrip } = renderTrimmer();
      addSong();
      expect(slider("Inicio del audio")).toBeInTheDocument();
      expect(screen.queryByRole("slider", { name: "Inicio del video" })).toBe(
        null
      );
      expect(screen.getByText(HINT)).toBeInTheDocument();

      drag(strip, 5, 5)();
      expect(slider("Inicio del video")).toBeInTheDocument();
      expect(screen.getByText("Mi canción")).toBeInTheDocument();
      expect(video.currentTime).toBe(0);
      // La línea está encima de las dos: cuenta la barra que hay debajo.
      drag(slider("Momento del video"), 0, 0, AUDIO_Y)();
      expect(audioStrip()).toHaveAttribute("data-selected");
      drag(audioStrip(), 5, 5, AUDIO_Y)();
      expect(audioStrip()).not.toHaveAttribute("data-selected");
      expect(strip).not.toHaveAttribute("data-selected");
      expect(video.currentTime).toBe(0);
    });

    it("al abrir un video que ya lo tiene, no hay ninguna barra seleccionada", () => {
      const { audioStrip } = renderTrimmer("video");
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
      const { video, audioStrip } = renderTrimmer();
      addSong();
      drag(slider("Inicio del audio"), 0, 3, AUDIO_Y)();
      expect(heard()).toEqual([3, 10, 43]);
      expect(video.currentTime).toBeCloseTo(3);
      act(() => state().endMerge());

      const release = drag(slider("Final del audio"), 10, 8, AUDIO_Y);
      expect(video.currentTime).toBeCloseTo(8);
      release();
      expect(heard()).toEqual([3, 8, 43]);
      // Al soltar, vuelve a donde entra.
      expect(video.currentTime).toBeCloseTo(3);
      act(() => state().endMerge());

      const releaseSong = holdAndDrag(audioStrip(), 6, 4);
      expect(audioStrip()).toHaveAttribute("data-held");
      expect(screen.getByText(/Audio: 0:45 – 0:50/)).toBeInTheDocument();
      releaseSong();
      expect(audioStrip()).not.toHaveAttribute("data-held");
      expect(heard()).toEqual([3, 8, 45]);
      // La canción pasa por debajo de la línea, que sigue donde estaba.
      expect(video.currentTime).toBeCloseTo(3);
      // Añadirlo, las dos asas y la onda.
      expect(state().videoPast).toHaveLength(4);
      act(() => state().undoVideo());
      expect(heard()).toEqual([3, 8, 43]);
      expect(state().videoClip).toBeNull();
    });

    it("sin mantenerla pulsada, arrastrar su barra mueve la línea", () => {
      const { video, audioStrip } = renderTrimmer();
      addSong();
      drag(audioStrip(), 6, 4, AUDIO_Y)();
      expect(video.currentTime).toBeCloseTo(4);
      expect(heard()).toEqual([0, 10, 40]);
    });

    it("mantenerla pulsada la selecciona, también con la línea encima, y soltarla sin moverla no cuenta como un toque", () => {
      const { audioStrip } = renderTrimmer();
      addSong();
      act(() => selectStrip(null));
      const release = holdAndDrag(slider("Momento del video"), 0, 0);
      expect(audioStrip()).toHaveAttribute("data-selected");
      release();
      expect(audioStrip()).toHaveAttribute("data-selected");
      expect(heard()).toEqual([0, 10, 40]);
      expect(state().videoPast).toHaveLength(1);
    });

    it("uno más corto que el video cambia de momento", () => {
      const { audioStrip } = renderTrimmer();
      addSong();
      act(() => {
        const { audio } = state();
        state().setAudio({ ...audio!, duration: 4, start: 0, length: 4 });
      });
      expect(
        screen.getByText("/ 0:10 · Mantén pulsado para moverlo")
      ).toBeInTheDocument();
      holdAndDrag(audioStrip(), 1, 4)();
      expect(heard()).toEqual([3, 7, 0]);
    });

    it("el disco abre la tarjeta de la canción, que se pone sin salir de Reproductor", async () => {
      const user = userEvent.setup();
      renderTrimmer();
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
      renderTrimmer();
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
