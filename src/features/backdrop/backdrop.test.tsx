import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gradientToCss, stopsToCss } from "../../editor/engine/fill/css";
import { STILL_MOTION } from "../../editor/engine/fill/meshMotion";
import {
  DEFAULT_GRADIENT,
  GRADIENT_PRESETS,
} from "../../editor/engine/fill/presets";
import { PHOTO_FILTERS } from "../../editor/engine/filters/definitions";
import type { Backdrop, Gradient, PhotoFilter } from "../../editor/model/types";
import {
  createInitialState,
  editorStore,
} from "../../editor/store/editorStore";
import { currentAnimationTime } from "../../editor/stage/animationClock";
import { comparisonStore } from "../../editor/stage/comparisonStore";
import { createFakeVideoSource, mockObjectUrls } from "../../test/video";
import { TooltipProvider } from "../../components/ui/Tooltip";
import { adjustingStore } from "../../components/ui/adjusting";
import { DESKTOP_QUERY } from "../../hooks/useMediaQuery";
import { mockMediaQueries } from "../../test/media";
import BackdropHelp from "./components/BackdropHelp/BackdropHelp";
import BackdropPanel from "./components/BackdropPanel/BackdropPanel";
import { DEFAULT_MESH, MESH_PRESETS } from "./constants/meshPresets";

/** Toca «Restablecer» y responde al diálogo que pregunta si se está seguro. */
const resetAndAnswer = async (
  title: string,
  answer: "Restablecer" | "Cancelar"
) => {
  await userEvent.click(screen.getByRole("button", { name: "Restablecer" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(within(dialog).getByText(title)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: answer }));
};

// jsdom no tiene WebGL ni contexto 2D: los filtros «se pintan» sin pintar.
vi.mock("../../editor/engine/filters/filterWebGl", () => ({
  canPaintFilters: () => true,
  copyPhotoForFilter: () => document.createElement("canvas"),
  paintFilterWithWebGl: () => null,
}));
vi.mock("../../editor/engine/filters/paintFilter", () => ({
  paintFilterThumbnail: () => undefined,
}));

const gradient = (): Gradient => ({
  type: "linear",
  angle: 90,
  center: { x: 0.5, y: 0.25 },
  stops: [
    { id: "a", color: { r: 255, g: 0, b: 0, a: 1 }, offset: 0.2 },
    { id: "b", color: { r: 0, g: 0, b: 255, a: 0.5 }, offset: 1 },
  ],
});

describe("gradientToCss", () => {
  it("lineal, radial y cónico con la sintaxis de CSS", () => {
    const stops = "rgba(255, 0, 0, 1) 20%, rgba(0, 0, 255, 0.5) 100%";
    expect(gradientToCss(gradient())).toBe(`linear-gradient(90deg, ${stops})`);
    expect(gradientToCss({ ...gradient(), type: "radial" })).toBe(
      `radial-gradient(ellipse farthest-corner at 50% 25%, ${stops})`
    );
    // El cónico lleva el primer color desde el 0 %, para poder repetirse.
    expect(gradientToCss({ ...gradient(), type: "conic" })).toBe(
      `conic-gradient(from 90deg at 50% 25%, rgba(255, 0, 0, 1) 0%, ${stops})`
    );
    expect(stopsToCss(gradient().stops)).toBe(
      `linear-gradient(90deg, ${stops})`
    );
  });
});

describe("BackdropPanel", () => {
  beforeEach(() => {
    mockObjectUrls();
    editorStore.setState({ ...createInitialState(), mode: "draw" });
  });

  it("las pestañas ponen color, degradado o nada (cada una es un paso del historial)", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    expect(editorStore.getState().backdrop.fill?.kind).toBe("color");

    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    expect(editorStore.getState().backdrop.fill?.kind).toBe("gradient");
    expect(screen.getByRole("slider", { name: "Ángulo" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Ninguno" }));
    expect(editorStore.getState().backdrop.fill).toBeNull();
    expect(editorStore.getState().past).toHaveLength(3);
  });

  it("el icono de ayuda explica que el fondo es uno solo y va sobre la imagen principal", async () => {
    render(
      <TooltipProvider>
        <BackdropHelp />
      </TooltipProvider>
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Sobre el fondo" })
    );
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip).toHaveTextContent("Solo puedes usar un fondo:");
    expect(tooltip).toHaveTextContent("No afecta a los trazos");
    expect(tooltip).toHaveTextContent("puedes usar filtros solo si");
  });

  it("arrastrar en el selector de color aparta el panel hasta soltar", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    const area = screen.getByRole("slider", { name: "Color" });
    fireEvent.pointerDown(area);
    expect(adjustingStore.getState().isAdjusting).toBe(true);
    expect(area.closest("[data-dragging]")).not.toBeNull();

    fireEvent.pointerUp(window);
    expect(adjustingStore.getState().isAdjusting).toBe(false);
    expect(area.closest("[data-dragging]")).toBeNull();
  });

  it("solo los degradados tienen opacidad; el color deja la capa opaca", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    const opacity = screen.getByRole("slider", { name: "Opacidad" });
    opacity.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(editorStore.getState().backdrop.opacity).toBeLessThan(1);

    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    expect(screen.queryByRole("slider", { name: "Opacidad" })).toBeNull();
    expect(editorStore.getState().backdrop.opacity).toBe(1);
  });

  it("un preset cambia el degradado; la forma radial no tiene ángulo", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    await userEvent.click(screen.getByRole("button", { name: "Fuego" }));
    const { fill } = editorStore.getState().backdrop;
    expect(fill?.kind === "gradient" && fill.gradient.type).toBe("radial");
    expect(screen.queryByRole("slider", { name: "Ángulo" })).toBeNull();
  });

  it("en radial, «Óvalo | Círculo» va en lugar del ángulo y un preset no cambia la forma", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    expect(screen.queryByRole("radio", { name: "Círculo" })).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: "Radial" }));
    expect(screen.queryByRole("slider", { name: "Ángulo" })).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Círculo" }));
    const shape = () => {
      const { fill } = editorStore.getState().backdrop;
      return fill?.kind === "gradient" ? fill.gradient.radialShape : null;
    };
    expect(shape()).toBe("circle");

    await userEvent.click(screen.getByRole("button", { name: "Fuego" }));
    expect(shape()).toBe("circle");
    expect(screen.getByRole("radio", { name: "Círculo" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
  });

  it("«Restablecer» pregunta antes y deja el degradado con el que se empezó en la forma de ahora, opaco y en modo normal", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    await userEvent.click(screen.getByRole("radio", { name: "Radial" }));
    await userEvent.click(screen.getByRole("radio", { name: "Círculo" }));
    const { backdrop, setBackdrop } = editorStore.getState();
    act(() => setBackdrop({ ...backdrop, opacity: 0.4, blend: "multiply" }));
    const gradient = () => {
      const { fill } = editorStore.getState().backdrop;
      return fill?.kind === "gradient" ? fill.gradient : null;
    };
    const edited = gradient();

    await resetAndAnswer("¿Restablecer el degradado?", "Cancelar");
    expect(gradient()).toEqual(edited);
    expect(editorStore.getState().backdrop.opacity).toBe(0.4);

    const pastLength = editorStore.getState().past.length;
    await resetAndAnswer("¿Restablecer el degradado?", "Restablecer");
    // Todo en un solo paso del historial.
    expect(editorStore.getState().past).toHaveLength(pastLength + 1);
    expect(editorStore.getState().backdrop).toMatchObject({
      opacity: 1,
      blend: "source-over",
    });
    // «Clásico», en radial y en óvalo.
    expect(gradient()).toEqual({ ...DEFAULT_GRADIENT, type: "radial" });
    expect(screen.getByRole("radio", { name: "Óvalo" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
  });

  it("el degradado con el que se empieza cuenta como elegido: al pasarlo a Cónico no hay nada que restablecer, y no se cambia por el primer cónico", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    const resetButton = screen.getByRole("button", { name: "Restablecer" });
    expect(resetButton).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Cónico" }));
    expect(resetButton).toBeDisabled();

    await userEvent.click(screen.getByRole("checkbox", { name: "Espejo" }));
    await resetAndAnswer("¿Restablecer el degradado?", "Restablecer");
    const clasico = GRADIENT_PRESETS.find((preset) => preset.id === "clasico");
    expect(editorStore.getState().backdrop.fill).toEqual({
      kind: "gradient",
      gradient: { ...clasico?.gradient, type: "conic", presetId: "clasico" },
    });
    expect(resetButton).toBeDisabled();
  });

  it("«Restablecer» deja el preset elegido, pero con sus colores, paradas y ángulo de siempre; sin cambios, está desactivado", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    await userEvent.click(screen.getByRole("button", { name: "Océano" }));
    const resetButton = screen.getByRole("button", { name: "Restablecer" });
    expect(resetButton).toBeDisabled();
    // «Óvalo» es como empieza: elegirlo no cuenta como un cambio.
    await userEvent.click(screen.getByRole("radio", { name: "Radial" }));
    await userEvent.click(screen.getByRole("radio", { name: "Círculo" }));
    await userEvent.click(screen.getByRole("radio", { name: "Óvalo" }));
    expect(resetButton).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Lineal" }));
    const { backdrop, setBackdrop } = editorStore.getState();
    if (backdrop.fill?.kind !== "gradient") throw new Error("Sin degradado");
    const chosen = backdrop.fill.gradient;
    const [first, ...rest] = chosen.stops;
    const red = { r: 255, g: 0, b: 0, a: 1 };
    act(() =>
      setBackdrop({
        ...backdrop,
        fill: {
          kind: "gradient",
          gradient: {
            ...chosen,
            angle: 45,
            center: { x: 0.2, y: 0.8 },
            stops: [{ ...first, color: red }, ...rest],
          },
        },
        opacity: 0.6,
      })
    );

    await resetAndAnswer("¿Restablecer el degradado?", "Restablecer");
    const oceano = GRADIENT_PRESETS.find((preset) => preset.id === "oceano");
    const { fill, opacity } = editorStore.getState().backdrop;
    expect(fill).toEqual({
      kind: "gradient",
      gradient: { ...oceano?.gradient, presetId: "oceano" },
    });
    expect(opacity).toBe(1);
    expect(resetButton).toBeDisabled();
  });

  it("Lineal, Radial y Cónico comparten la opacidad y el modo de fusión; Manchas y Color tienen los suyos", async () => {
    render(<BackdropPanel />);
    const setLayer = (layer: Pick<Backdrop, "opacity" | "blend">) => {
      const { backdrop, setBackdrop } = editorStore.getState();
      act(() => setBackdrop({ ...backdrop, ...layer }));
    };
    const layer = () => {
      const { opacity, blend } = editorStore.getState().backdrop;
      return { opacity, blend };
    };
    const chooseShape = (name: string) =>
      userEvent.click(screen.getByRole("radio", { name }));

    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    setLayer({ opacity: 0.4, blend: "multiply" });
    await chooseShape("Radial");
    expect(layer()).toEqual({ opacity: 0.4, blend: "multiply" });
    await chooseShape("Manchas");
    expect(layer()).toEqual({ opacity: 1, blend: "source-over" });
    setLayer({ opacity: 0.7, blend: "screen" });
    await chooseShape("Cónico");
    expect(layer()).toEqual({ opacity: 0.4, blend: "multiply" });
    await chooseShape("Manchas");
    expect(layer()).toEqual({ opacity: 0.7, blend: "screen" });

    // Color, siempre opaco, con su propio modo de fusión.
    await chooseShape("Color");
    expect(layer()).toEqual({ opacity: 1, blend: "source-over" });
    setLayer({ opacity: 1, blend: "overlay" });
    await chooseShape("Degradado");
    expect(layer()).toEqual({ opacity: 0.7, blend: "screen" });
    await chooseShape("Color");
    expect(layer()).toEqual({ opacity: 1, blend: "overlay" });
  });

  it("«Repeticiones» solo con el cónico, y cambia el degradado", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    expect(screen.queryByRole("slider", { name: "Repeticiones" })).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: "Cónico" }));
    screen.getByRole("slider", { name: "Repeticiones" }).focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    const { fill } = editorStore.getState().backdrop;
    expect(fill?.kind === "gradient" && fill.gradient.repetitions).toBe(3);
  });

  it("«Bordes duros» solo con el cónico, y se activa y desactiva", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    expect(screen.queryByRole("checkbox", { name: "Bordes duros" })).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: "Cónico" }));
    const hardEdges = () => {
      const { fill } = editorStore.getState().backdrop;
      return fill?.kind === "gradient" && fill.gradient.hasHardEdges;
    };
    const checkbox = screen.getByRole("checkbox", { name: "Bordes duros" });
    await userEvent.click(checkbox);
    expect(hardEdges()).toBe(true);
    await userEvent.click(checkbox);
    expect(hardEdges()).toBe(false);
  });

  it("«Espejo» va entre «Repeticiones» y «Bordes duros», y se activa", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    await userEvent.click(screen.getByRole("radio", { name: "Cónico" }));
    const mirror = screen.getByRole("checkbox", { name: "Espejo" });
    const before = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(
      before(screen.getByRole("slider", { name: "Repeticiones" }), mirror)
    ).toBe(true);
    expect(
      before(mirror, screen.getByRole("checkbox", { name: "Bordes duros" }))
    ).toBe(true);

    await userEvent.click(mirror);
    const { fill } = editorStore.getState().backdrop;
    expect(fill?.kind === "gradient" && fill.gradient.isMirrored).toBe(true);
  });

  it("tocar una parada abre su color en un globo, que cambia esa parada", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    // El selector no está en el panel: sale al tocar una parada.
    expect(screen.queryByLabelText("Hex")).toBeNull();
    expect(
      screen.getByText(
        "Toca la barra de colores para añadir una parada. Selecciona una parada para cambiar su color."
      )
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("slider", { name: "Parada 2" }));
    const popover = screen.getByRole("dialog", {
      name: "Color de la parada 2",
    });
    const hex = within(popover).getByLabelText("Hex");
    fireEvent.change(hex, { target: { value: "00ff00" } });
    const { fill } = editorStore.getState().backdrop;
    expect(fill?.kind === "gradient" && fill.gradient.stops[1].color).toEqual({
      r: 0,
      g: 255,
      b: 0,
      a: 1,
    });

    // Escape lo cierra y el foco vuelve a la parada.
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("slider", { name: "Parada 2" })).toHaveFocus();
  });

  it("los presets van encima de la vista previa, en una fila desplazable", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    const presets = screen.getByRole("group", { name: "Degradados" });
    const preview = screen.getByLabelText(/Centro del degradado|Vista previa/);
    expect(
      presets.compareDocumentPosition(preview) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(presets).toHaveAttribute("data-scrollable");
  });

  it("la vista previa del degradado tiene la forma del lienzo (vertical, cuadrado u horizontal)", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    const preview = () =>
      screen.getByLabelText(/Centro del degradado|Vista previa/);
    const withCanvas = (width: number, height: number) =>
      act(() => editorStore.setState({ canvasSize: { width, height } }));

    withCanvas(1080, 1920);
    expect(preview().style.aspectRatio).toBe("1080 / 1920");
    expect(preview()).toHaveAttribute("data-portrait");

    withCanvas(1080, 1080);
    expect(preview()).not.toHaveAttribute("data-portrait");
    expect(preview()).not.toHaveAttribute("data-landscape");

    // En horizontal ocupa todo el ancho del panel.
    withCanvas(1920, 1080);
    expect(preview().style.aspectRatio).toBe("1920 / 1080");
    expect(preview()).not.toHaveAttribute("data-portrait");
    expect(preview()).toHaveAttribute("data-landscape");
  });

  it("el modo de fusión solo aparece con una foto", async () => {
    const { unmount } = render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    expect(screen.queryByLabelText("Modo de fusión")).toBeNull();
    unmount();

    editorStore.setState({
      photo: {
        source: document.createElement("canvas"),
        preview: null,
        mimeType: "image/png",
        fileName: "foto",
        file: null,
        video: null,
      },
    });
    render(<BackdropPanel />);
    await userEvent.selectOptions(
      screen.getByLabelText("Modo de fusión"),
      "multiply"
    );
    expect(editorStore.getState().backdrop.blend).toBe("multiply");
  });

  describe("sobre una foto, la capa no la tapa al empezar", () => {
    const layer = () => {
      const { opacity, blend } = editorStore.getState().backdrop;
      return { opacity, blend };
    };
    const currentColor = () => {
      const { fill } = editorStore.getState().backdrop;
      if (fill?.kind !== "color") throw new Error("El fondo no es un color");
      return fill.color;
    };
    const choose = (name: string) =>
      userEvent.click(screen.getByRole("radio", { name }));

    beforeEach(() => {
      editorStore.setState({
        photo: {
          source: document.createElement("canvas"),
          preview: document.createElement("canvas"),
          mimeType: "image/png",
          fileName: "foto",
          file: null,
          video: null,
        },
      });
      render(
        <TooltipProvider>
          <BackdropPanel />
        </TooltipProvider>
      );
    });

    it("el color empieza al 50 % y las muestras conservan la transparencia", async () => {
      await choose("Color");
      expect(currentColor()).toEqual({ r: 255, g: 255, b: 255, a: 0.5 });
      await userEvent.click(
        screen.getByRole("button", { name: "Color #ff3b60" })
      );
      expect(currentColor()).toEqual({ r: 255, g: 59, b: 96, a: 0.5 });
    });

    it("el degradado y las manchas empiezan al 50 %, y «Restablecer» vuelve ahí; un filtro es opaco", async () => {
      await choose("Degradado");
      expect(layer()).toEqual({ opacity: 0.5, blend: "source-over" });
      expect(
        screen.getByRole("button", { name: "Restablecer" })
      ).toBeDisabled();

      const { backdrop, setBackdrop } = editorStore.getState();
      act(() => setBackdrop({ ...backdrop, opacity: 1, blend: "multiply" }));
      await resetAndAnswer("¿Restablecer el degradado?", "Restablecer");
      expect(layer()).toEqual({ opacity: 0.5, blend: "source-over" });

      await choose("Manchas");
      expect(layer().opacity).toBe(0.5);
      await choose("Filtros");
      expect(layer().opacity).toBe(1);
    });
  });

  it("con un video de fondo, los textos hablan del video", async () => {
    editorStore.setState({
      photo: {
        source: null,
        preview: null,
        mimeType: null,
        fileName: "clip",
        file: null,
        video: createFakeVideoSource(),
      },
    });
    render(<BackdropPanel />);
    expect(screen.getByText(/^El video se ve tal cual\./)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    expect(
      screen.getByRole("heading", { name: "Sobre el video" })
    ).toBeInTheDocument();
    // Como sobre una foto, la capa de color se puede fundir con el video.
    expect(screen.getByLabelText("Modo de fusión")).toBeInTheDocument();
  });
});

describe("BackdropPanel: manchas", () => {
  beforeEach(() => {
    editorStore.setState({ ...createInitialState(), mode: "draw" });
  });

  const currentMesh = () => {
    const { fill } = editorStore.getState().backdrop;
    if (fill?.kind !== "mesh") throw new Error("El fondo no es de manchas");
    return fill.mesh;
  };

  const chooseMesh = async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    await userEvent.click(screen.getByRole("radio", { name: "Manchas" }));
  };

  it("con las manchas animadas, «Todas las manchas» tiene una ayuda sobre el movimiento", async () => {
    render(
      <TooltipProvider>
        <BackdropPanel />
      </TooltipProvider>
    );
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    await userEvent.click(screen.getByRole("radio", { name: "Manchas" }));
    const helpName = "Sobre el movimiento de todas las manchas";
    expect(
      screen.queryByRole("button", { name: helpName })
    ).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("radio", { name: "Animado" }));
    await userEvent.click(screen.getByRole("button", { name: helpName }));
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "Con 50 %, cada mancha se mueve tal como la configuraste"
    );
  });

  it("quitar y añadir hasta 7; al volver de otra pestaña siguen las mismas", async () => {
    await chooseMesh();
    // El primer preset («Bosque») ya tiene 7.
    const add = screen.getByRole("button", { name: "Añadir mancha" });
    expect(currentMesh().blobs).toHaveLength(7);
    expect(add).toBeDisabled();

    await userEvent.click(
      screen.getByRole("button", { name: "Quitar mancha" })
    );
    expect(currentMesh().blobs).toHaveLength(6);
    await userEvent.click(add);
    expect(currentMesh().blobs).toHaveLength(7);
    // La nueva queda elegida para editarla.
    expect(screen.getByRole("radio", { name: "Mancha 7" })).toHaveAttribute(
      "aria-checked",
      "true"
    );

    // Con el color base elegido no hay mancha que quitar.
    await userEvent.click(screen.getByRole("radio", { name: "Color base" }));
    expect(
      screen.getByRole("button", { name: "Quitar mancha" })
    ).toBeDisabled();

    const edited = currentMesh();
    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    expect(currentMesh()).toEqual(edited);
  });

  it("Ctrl + flechas cambia de sitio la mancha con el foco, en un paso del historial", async () => {
    await chooseMesh();
    const ids = currentMesh().blobs.map(({ id }) => id);
    const pastLength = editorStore.getState().past.length;
    const first = screen.getByRole("radio", { name: "Mancha 1" });
    // La descripción visible explica que se puede cambiar el orden.
    expect(first).toHaveAccessibleDescription(
      /^Arrastra un color para cambiar el orden/
    );

    first.focus();
    await userEvent.keyboard("{Control>}{ArrowRight}{/Control}");
    expect(currentMesh().blobs.map(({ id }) => id)).toEqual([
      ids[1],
      ids[0],
      ...ids.slice(2),
    ]);
    expect(editorStore.getState().past).toHaveLength(pastLength + 1);
    // El foco sigue en la misma mancha, que ahora es la segunda.
    expect(screen.getByRole("radio", { name: "Mancha 2" })).toHaveFocus();

    // Más a la izquierda de la primera no hay sitio: no cambia nada.
    screen.getByRole("radio", { name: "Mancha 1" }).focus();
    await userEvent.keyboard("{Control>}{ArrowLeft}{/Control}");
    expect(editorStore.getState().past).toHaveLength(pastLength + 1);
  });

  it("«Restablecer» vuelve a las manchas de partida (opacas y en modo normal) y, si se animaban, siguen animadas", async () => {
    render(
      <TooltipProvider>
        <BackdropPanel />
      </TooltipProvider>
    );
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    await userEvent.click(screen.getByRole("radio", { name: "Manchas" }));
    await userEvent.click(screen.getByRole("radio", { name: "Animado" }));
    await userEvent.click(screen.getByRole("button", { name: "Mezclar" }));
    expect(currentMesh()).not.toEqual({
      ...DEFAULT_MESH,
      motion: { ...STILL_MOTION, isAnimated: true },
    });

    const { backdrop, setBackdrop } = editorStore.getState();
    act(() => setBackdrop({ ...backdrop, opacity: 0.4, blend: "screen" }));
    await resetAndAnswer("¿Restablecer las manchas?", "Restablecer");
    expect(editorStore.getState().backdrop).toMatchObject({
      opacity: 1,
      blend: "source-over",
    });
    expect(currentMesh()).toEqual({
      ...DEFAULT_MESH,
      motion: { ...STILL_MOTION, isAnimated: true },
    });
  });

  it("«Restablecer» deja el preset de manchas elegido, como es; recién elegido, está desactivado", async () => {
    await chooseMesh();
    const resetButton = screen.getByRole("button", { name: "Restablecer" });
    await userEvent.click(screen.getByRole("button", { name: "Neón" }));
    expect(resetButton).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Mezclar" }));
    expect(resetButton).toBeEnabled();
    await resetAndAnswer("¿Restablecer las manchas?", "Restablecer");
    const neon = MESH_PRESETS.find(({ id }) => id === "neon");
    expect(currentMesh()).toEqual({ ...neon?.mesh, presetId: "neon" });
    expect(resetButton).toBeDisabled();
  });

  it("tocar una muestra de la fila de colores abre su color en un globo", async () => {
    await chooseMesh();
    expect(screen.queryByLabelText("Hex")).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: "Color base" }));
    const hex = within(
      screen.getByRole("dialog", { name: "Color base" })
    ).getByLabelText("Hex");
    fireEvent.change(hex, { target: { value: "123456" } });
    expect(currentMesh().base).toMatchObject({ r: 0x12, g: 0x34, b: 0x56 });
  });

  it("las flechas mueven la mancha elegida, en un solo paso del historial", async () => {
    await chooseMesh();
    const before = currentMesh().blobs[0].center;
    screen.getByLabelText(/Posición de las manchas/).focus();
    await userEvent.keyboard(
      "{ArrowRight}{ArrowRight}{Shift>}{ArrowDown}{/Shift}"
    );

    const after = currentMesh().blobs[0].center;
    expect(after.x).toBeCloseTo(before.x + 0.02);
    expect(after.y).toBeCloseTo(before.y + 0.1);
    // «Degradado», «Manchas» y el movimiento.
    expect(editorStore.getState().past).toHaveLength(3);
  });
});

describe("BackdropPanel: filtros", () => {
  const openPhoto = () =>
    editorStore.setState({
      photo: {
        source: document.createElement("canvas"),
        preview: document.createElement("canvas"),
        mimeType: "image/png",
        fileName: "foto",
        file: null,
        video: null,
      },
    });

  const currentFilter = (): PhotoFilter => {
    const { fill } = editorStore.getState().backdrop;
    if (fill?.kind !== "filter") throw new Error("El fondo no tiene filtro");
    return fill.filter;
  };

  // El icono de información de Pausar es un tooltip de Radix: en la app lo
  // da la raíz.
  const renderPanel = () =>
    render(
      <TooltipProvider>
        <BackdropPanel />
      </TooltipProvider>
    );

  beforeEach(() => {
    editorStore.setState({ ...createInitialState(), mode: "draw" });
  });

  it("la pestaña Filtros solo aparece con una foto", () => {
    const { unmount } = renderPanel();
    expect(screen.queryByRole("radio", { name: "Filtros" })).toBeNull();
    unmount();

    openPhoto();
    renderPanel();
    expect(screen.getByRole("radio", { name: "Filtros" })).toBeInTheDocument();
  });

  it("Filtros aplica Dibujo; otro filtro lo cambia y vuelve con sus ajustes", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    expect(currentFilter().id).toBe("drawing");

    await userEvent.click(screen.getByRole("radio", { name: "Retro" }));
    expect(currentFilter().id).toBe("retro");
    await userEvent.click(screen.getByRole("checkbox", { name: "Rejilla" }));
    expect(currentFilter().settings).toMatchObject({ hasGrid: false });

    // Al volver de otra pestaña, el último filtro con lo que se ajustó.
    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    expect(currentFilter()).toMatchObject({
      id: "retro",
      settings: { hasGrid: false },
    });
  });

  it("los números se eligen entre 5 niveles, con el de partida entre ellos; elegir uno es un solo paso del historial", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    expect(screen.queryByRole("slider")).toBeNull();
    // El de partida (70 %) ocupa el lugar del 75 %.
    const ink = screen.getByRole("radiogroup", { name: "Grosor de tinta" });
    expect(
      within(ink)
        .getAllByRole("radio")
        .map((radio) => radio.textContent)
    ).toEqual(["0 %", "25 %", "50 %", "70 %", "100 %"]);
    expect(within(ink).getByRole("radio", { name: "70 %" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    // Los tonos, en número.
    expect(
      within(screen.getByRole("radiogroup", { name: "Tonos" }))
        .getAllByRole("radio")
        .map((radio) => radio.textContent)
    ).toEqual(["2", "4", "7", "10", "12"]);

    await userEvent.click(within(ink).getByRole("radio", { name: "100 %" }));
    expect(currentFilter().settings).toMatchObject({ inkWidth: 1 });
    // «Filtros» y el nivel.
    expect(editorStore.getState().past).toHaveLength(2);
  });

  it("Luces difusas: tocar un color abre su selector; cambiarlo varias veces es un solo paso del historial", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    await userEvent.click(
      screen.getByRole("radio", { name: "Luces difusas, animado" })
    );
    const stepsBefore = editorStore.getState().past.length;

    await userEvent.click(screen.getByRole("button", { name: "Color 2" }));
    const hex = within(
      screen.getByRole("dialog", { name: "Color 2" })
    ).getByLabelText("Hex");
    fireEvent.change(hex, { target: { value: "ffff00" } });
    fireEvent.change(hex, { target: { value: "ffffff" } });

    const { colors } = PHOTO_FILTERS.bokeh.defaults;
    expect(currentFilter().settings).toMatchObject({
      colors: [
        colors[0],
        { r: 255, g: 255, b: 255, a: 1 },
        colors[2],
        colors[3],
      ],
    });
    expect(editorStore.getState().past).toHaveLength(stepsBefore + 1);
  });

  it("en el móvil, un filtro animado se queda quieto con el panel abierto y sigue al cerrarlo; en escritorio se mueve", async () => {
    openPhoto();
    const chooseBubbles = async () => {
      await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
      await userEvent.click(
        screen.getByRole("radio", { name: "Burbujas, animado" })
      );
    };
    const now = vi.spyOn(performance, "now");

    mockMediaQueries(() => false);
    const { unmount } = renderPanel();
    await chooseBubbles();
    // Sin pausa en el documento: el botón sigue en «Pausar».
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    now.mockReturnValue(1_000_000);
    const frozen = currentAnimationTime(null);
    now.mockReturnValue(1_005_000);
    expect(currentAnimationTime(null)).toBe(frozen);
    // La hoja termina de cerrarse: sigue desde el mismo fotograma.
    unmount();
    now.mockReturnValue(1_006_000);
    expect(currentAnimationTime(null)).toBeCloseTo(frozen + 1, 6);

    mockMediaQueries((query) => query === DESKTOP_QUERY);
    renderPanel();
    await chooseBubbles();
    const running = currentAnimationTime(null);
    now.mockReturnValue(1_008_000);
    expect(currentAnimationTime(null)).toBeCloseTo(running + 2, 6);
    now.mockRestore();
  });

  it("en el móvil, mientras un filtro animado se mueve, un aviso junto a Pausar dice que hay que cerrar el panel; en pausa o en escritorio, no", async () => {
    openPhoto();
    const hint = "Para ver el filtro en movimiento tendrás que cerrar el panel";
    // En jsdom no hay medidas: Radix lo cree fuera de la vista y lo oculta
    // (`hideWhenDetached`). Lo que cuenta aquí es si está o no.
    const getHint = () => screen.getByRole("tooltip", { hidden: true });
    const chooseBubbles = async () => {
      await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
      await userEvent.click(
        screen.getByRole("radio", { name: "Burbujas, animado" })
      );
    };

    mockMediaQueries(() => false);
    const { unmount } = renderPanel();
    await chooseBubbles();
    expect(getHint()).toHaveTextContent(hint);
    expect(
      screen.getByRole("button", { name: "Pausar" })
    ).toHaveAccessibleDescription(hint);

    await userEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Reanudar" }));
    expect(getHint()).toHaveTextContent(hint);
    unmount();

    mockMediaQueries((query) => query === DESKTOP_QUERY);
    renderPanel();
    await chooseBubbles();
    expect(screen.queryByRole("tooltip", { hidden: true })).toBeNull();
  });

  it("Nubes: «Dónde pasan» elige por dónde van las nubes", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    await userEvent.click(
      screen.getByRole("radio", { name: "Nubes, animado" })
    );

    const where = screen.getByRole("radiogroup", { name: "Dónde pasan" });
    expect(
      within(where).getByRole("radio", { name: "Arriba" })
    ).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(where).getByRole("radio", { name: "Abajo" }));
    expect(currentFilter().settings).toMatchObject({ position: "bottom" });
  });

  it("Nubes: los números se eligen entre 5 niveles en %, cada toque un paso del historial; el viento dice hacia dónde", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    await userEvent.click(
      screen.getByRole("radio", { name: "Nubes, animado" })
    );
    expect(screen.queryByRole("slider")).toBeNull();

    const amount = screen.getByRole("radiogroup", { name: "Cantidad" });
    expect(
      within(amount)
        .getAllByRole("radio")
        .map((radio) => radio.textContent)
    ).toEqual(["10 %", "25 %", "50 %", "75 %", "100 %"]);
    expect(within(amount).getByRole("radio", { name: "50 %" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    const pastLength = editorStore.getState().past.length;
    await userEvent.click(within(amount).getByRole("radio", { name: "100 %" }));
    expect(currentFilter().settings).toMatchObject({ density: 1 });
    expect(editorStore.getState().past).toHaveLength(pastLength + 1);

    const wind = screen.getByRole("radiogroup", { name: "Viento" });
    expect(
      within(wind).getByRole("radio", { name: "50 % a la derecha" })
    ).toHaveAttribute("aria-checked", "true");
    await userEvent.click(
      within(wind).getByRole("radio", { name: "100 % a la izquierda" })
    );
    expect(currentFilter().settings).toMatchObject({ wind: -1 });
  });

  it("Pausar deja quieto un filtro animado; Restablecer vuelve a los ajustes de partida, al modo de fusión normal y deja de comparar", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    // Dibujo no se anima.
    expect(screen.getByRole("button", { name: "Pausar" })).toBeDisabled();

    await userEvent.click(screen.getByRole("radio", { name: "Tele, animado" }));
    await userEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(currentFilter().pausedAt).toEqual(expect.any(Number));
    expect(screen.getByRole("button", { name: "Reanudar" })).toBeEnabled();

    await userEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Interferencia" })
      ).getByRole("radio", { name: "100 %" })
    );
    await userEvent.click(screen.getByRole("button", { name: "Comparar" }));
    expect(comparisonStore.getState().isComparing).toBe(true);
    // «Tele» tiene modo de fusión.
    act(() =>
      editorStore.setState((state) => ({
        backdrop: { ...state.backdrop, blend: "screen" },
      }))
    );

    await resetAndAnswer("¿Restablecer el filtro?", "Restablecer");
    expect(editorStore.getState().backdrop.blend).toBe("source-over");
    expect(currentFilter().settings).toMatchObject({ interference: 0.75 });
    // La pausa no se restablece.
    expect(currentFilter().pausedAt).toEqual(expect.any(Number));
    expect(comparisonStore.getState().isComparing).toBe(false);
  });

  it("con el foco en «Modo de fusión», el panel se aparta y solo queda el select", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    const select = screen.getByLabelText("Modo de fusión");
    act(() => select.focus());
    expect(adjustingStore.getState().isAdjusting).toBe(true);
    expect(select.parentElement).toHaveAttribute("data-dragging");
    act(() => select.blur());
    expect(adjustingStore.getState().isAdjusting).toBe(false);
    expect(select.parentElement).not.toHaveAttribute("data-dragging");
  });

  it("en escritorio, al elegir un modo de fusión el panel vuelve; en el móvil sigue apartado", async () => {
    openPhoto();
    mockMediaQueries((query) => query === DESKTOP_QUERY);
    const { unmount } = renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Color" }));
    await userEvent.selectOptions(
      screen.getByLabelText("Modo de fusión"),
      "Multiplicar"
    );
    expect(editorStore.getState().backdrop.blend).toBe("multiply");
    expect(adjustingStore.getState().isAdjusting).toBe(false);
    unmount();

    mockMediaQueries(() => false);
    renderPanel();
    await userEvent.selectOptions(
      screen.getByLabelText("Modo de fusión"),
      "Trama"
    );
    expect(editorStore.getState().backdrop.blend).toBe("screen");
    expect(adjustingStore.getState().isAdjusting).toBe(true);
  });

  it("«Ojo de pez» no tiene modo de fusión y vuelve al normal; «Retro» sí lo tiene", async () => {
    openPhoto();
    editorStore.setState((state) => ({
      backdrop: { ...state.backdrop, blend: "multiply" },
    }));
    renderPanel();
    // Filtros tiene su propio modo de fusión: no hereda el de otra pestaña.
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    expect(editorStore.getState().backdrop.blend).toBe("source-over");
    await userEvent.click(screen.getByRole("radio", { name: "Retro" }));
    expect(screen.getByLabelText("Modo de fusión")).toBeInTheDocument();
    act(() =>
      editorStore.setState((state) => ({
        backdrop: { ...state.backdrop, blend: "multiply" },
      }))
    );

    await userEvent.click(screen.getByRole("radio", { name: "Ojo de pez" }));
    expect(screen.queryByLabelText("Modo de fusión")).toBeNull();
    expect(editorStore.getState().backdrop.blend).toBe("source-over");
  });

  it("el icono de información se abre al tocarlo y explica cómo se descarga un filtro en pausa", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    await userEvent.click(screen.getByRole("button", { name: "Sobre Pausar" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent(
      "solo podrás descargar como imagen"
    );
  });

  it("los atajos eligen filtro y comparan; las flechas no, con el foco en unos niveles", async () => {
    openPhoto();
    renderPanel();
    await userEvent.click(screen.getByRole("radio", { name: "Filtros" }));
    // El décimo filtro va con el 0, como en la fila de números.
    await userEvent.keyboard("0");
    expect(currentFilter().id).toBe("rain");
    await userEvent.keyboard("3");
    expect(currentFilter().id).toBe("retro");

    // Con el foco fuera del panel, como al volver al lienzo.
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("{ArrowRight}");
    expect(currentFilter().id).toBe("tv");
    await userEvent.keyboard("c");
    expect(comparisonStore.getState().isComparing).toBe(true);

    // Las flechas pasan a la opción de al lado, no al filtro de al lado.
    const interference = screen.getByRole("radiogroup", {
      name: "Interferencia",
    });
    within(interference).getByRole("radio", { name: "75 %" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(currentFilter().id).toBe("tv");
    expect(
      within(interference).getByRole("radio", { name: "100 %" })
    ).toHaveFocus();
  });
});
