import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { gradientToCss, stopsToCss } from "../../editor/engine/fill/css";
import type { Gradient } from "../../editor/model/types";
import {
  createInitialState,
  editorStore,
} from "../../editor/store/editorStore";
import { createFakeVideoSource, mockObjectUrls } from "../../test/video";
import BackdropPanel from "./components/BackdropPanel/BackdropPanel";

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

  it("«Quitar parada» va junto a la barra de paradas, antes del color", async () => {
    render(<BackdropPanel />);
    await userEvent.click(screen.getByRole("radio", { name: "Degradado" }));
    const stop = screen.getAllByRole("slider", { name: /parada/i })[0];
    const remove = screen.getByRole("button", { name: "Quitar parada" });
    const colorField = screen.getByRole("slider", { name: /matiz|hue/i });
    const before = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(before(stop, remove)).toBe(true);
    expect(before(remove, colorField)).toBe(true);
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

  it("con un video de fondo, los textos hablan del video", async () => {
    editorStore.setState({
      photo: {
        source: null,
        preview: null,
        mimeType: null,
        fileName: "clip",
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
