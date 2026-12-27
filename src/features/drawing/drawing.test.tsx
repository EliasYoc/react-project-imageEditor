import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getBrushPreset } from "../../editor/engine/brushes/presets";
import { NO_INSETS } from "../../editor/engine/viewport";
import {
  BRUSH_SIZE_RANGE,
  defaultFontSize,
  textSizeRange,
} from "../../editor/model/factories";
import TextEditorOverlay from "../../editor/stage/textEditor/TextEditorOverlay";
import { viewStore } from "../../editor/stage/viewStore";
import {
  createInitialState,
  editorStore,
} from "../../editor/store/editorStore";
import { selectElements } from "../../editor/store/selectors";
import BrushLibrary from "./components/BrushLibrary/BrushLibrary";
import ModeSwitcher from "./components/ModeSwitcher/ModeSwitcher";
import {
  PREVIEW_SIZE,
  previewPoints,
  previewStroke,
  previewStrokeSize,
} from "./utils/previewStroke";
import {
  SLIDER_STEPS,
  sizeToSlider,
  sliderToSize,
  stepSize,
} from "./utils/sizeScale";

// Konva no puede crear un lienzo en jsdom: el editor de texto se prueba sin el
// dibujo del texto (lo que dibuja se comprueba en el e2e).
vi.mock("../../editor/elements/textMeasure", async () => {
  const { fakeMeasureTextBox } = await import("../../test/fakeTextMeasure");
  return { measureTextBox: fakeMeasureTextBox };
});
vi.mock("../../editor/stage/textEditor/useTextEditorPaint", () => ({
  useTextEditorPaint: () => 0,
}));

describe("escala del slider de tamaño", () => {
  it("los extremos del slider son el tamaño mínimo y el máximo", () => {
    expect(sliderToSize(0, BRUSH_SIZE_RANGE)).toBe(1);
    expect(sliderToSize(SLIDER_STEPS, BRUSH_SIZE_RANGE)).toBe(200);
  });

  it("la mitad del slider da tamaños pequeños (escala cuadrática)", () => {
    expect(sliderToSize(SLIDER_STEPS / 2, BRUSH_SIZE_RANGE)).toBe(51);
  });

  it("ida y vuelta conserva el tamaño", () => {
    for (const size of [1, 2, 5, 16, 40, 120, 200]) {
      expect(
        sliderToSize(sizeToSlider(size, BRUSH_SIZE_RANGE), BRUSH_SIZE_RANGE)
      ).toBe(size);
    }
  });

  it("con el teclado, cada paso cambia el tamaño, también en los pequeños", () => {
    const { min, max } = BRUSH_SIZE_RANGE;
    for (let size: number = min; size < max; size++) {
      expect(stepSize(size, 1, BRUSH_SIZE_RANGE)).toBeGreaterThan(size);
      expect(stepSize(size + 1, -1, BRUSH_SIZE_RANGE)).toBeLessThan(size + 1);
    }
    expect(stepSize(max, 1, BRUSH_SIZE_RANGE)).toBe(max);
    expect(stepSize(min, -1, BRUSH_SIZE_RANGE)).toBe(min);
  });

  it("un tamaño pasado del límite no se mueve al lado contrario de la flecha", () => {
    // Un texto de 600 px de antes, con el máximo nuevo en 270.
    const range = { min: 22, max: 270 };
    expect(stepSize(600, 1, range)).toBe(600);
    expect(stepSize(600, -1, range)).toBeLessThan(600);
    expect(stepSize(10, -1, range)).toBe(10);
  });
});

describe("límites del tamaño de letra", () => {
  it("van del 2 % al 25 % del lado menor del documento", () => {
    expect(textSizeRange({ width: 1080, height: 1920 })).toEqual({
      min: 22,
      max: 270,
    });
    expect(textSizeRange({ width: 4000, height: 3000 })).toEqual({
      min: 60,
      max: 750,
    });
  });

  it("un texto nuevo con mucho zoom se queda en el mínimo del documento entero", () => {
    const canvas = { width: 1080, height: 1920 };
    expect(defaultFontSize(canvas, canvas)).toBe(86);
    // Con zoom solo se ve un trozo de 100 × 100: el 8 % serían 8 px.
    expect(defaultFontSize({ width: 100, height: 100 }, canvas)).toBe(22);
  });
});

describe("BrushLibrary", () => {
  beforeEach(() => {
    editorStore.setState({ ...createInitialState(), mode: "draw" });
  });

  it("muestra los pinceles por secciones y marca el actual", () => {
    render(<BrushLibrary />);
    expect(screen.getByRole("region", { name: "Dibujo" })).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Borradores" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pluma" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(
      screen.getAllByRole("button", { pressed: false }).length +
        screen.getAllByRole("button", { pressed: true }).length
    ).toBe(13);
  });

  it("los pinceles nuevos van al final de Dibujo, sin mover los anteriores", () => {
    render(<BrushLibrary />);
    const drawing = screen.getByRole("region", { name: "Dibujo" });
    expect(
      within(drawing)
        .getAllByRole("button", { pressed: false })
        .concat(within(drawing).getAllByRole("button", { pressed: true }))
        .sort((a, b) =>
          a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
            ? -1
            : 1
        )
        .map((button) => button.textContent)
    ).toEqual([
      "Pluma",
      "Marcador",
      "Lápiz",
      "Tiza",
      "Aerógrafo",
      "Spray",
      "Resaltador",
      "Caligrafía",
      "Neón",
      "Formas",
      "Desenfoque",
    ]);
  });

  it("«Realistas» tiene sus pinceles y los mismos borradores; al abrir, sale el grupo del último pincel de dibujo", async () => {
    const { unmount } = render(<BrushLibrary />);
    expect(screen.getByRole("radio", { name: "Básicos" })).toBeChecked();
    expect(screen.queryByRole("button", { name: "Grafito" })).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: "Realistas" }));
    const drawing = screen.getByRole("region", { name: "Dibujo" });
    expect(
      within(drawing)
        .getAllByRole("button")
        .map((button) => button.textContent)
    ).toEqual(["Grafito", "Acuarela", "Acuarela húmeda", "Mezclar con agua"]);
    expect(
      within(screen.getByRole("region", { name: "Borradores" })).getAllByRole(
        "button"
      )
    ).toHaveLength(2);

    await userEvent.click(
      within(drawing).getByRole("button", { name: "Grafito" })
    );
    unmount();
    render(<BrushLibrary />);
    expect(screen.getByRole("radio", { name: "Realistas" })).toBeChecked();
  });

  it("elegir un pincel lo activa y muestra sus ajustes", async () => {
    render(<BrushLibrary />);
    await userEvent.click(screen.getByRole("button", { name: "Tiza" }));
    expect(editorStore.getState().brush.presetId).toBe("chalk");
    expect(
      screen.getByRole("region", { name: "Ajustes de Tiza" })
    ).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Tamaño" })).toHaveAttribute(
      "aria-valuetext",
      "40 px"
    );
  });

  it("cada pincel tiene su vista previa (oculta a los lectores de pantalla)", () => {
    const { container } = render(<BrushLibrary />);
    const previews = container.querySelectorAll('canvas[aria-hidden="true"]');
    expect(previews).toHaveLength(13);
  });

  it("el Desenfoque está entre los pinceles de dibujo; en vez de «Opacidad» tiene «Intensidad»", async () => {
    render(<BrushLibrary />);
    const drawing = screen.getByRole("region", { name: "Dibujo" });
    await userEvent.click(
      within(drawing).getByRole("button", { name: "Desenfoque" })
    );
    expect(editorStore.getState().brush.presetId).toBe("blur");
    expect(
      within(screen.getByRole("region", { name: "Ajustes de Desenfoque" }))
        .getAllByRole("slider")
        .map((slider) => slider.getAttribute("aria-label"))
    ).toEqual(["Tamaño", "Intensidad", "Estabilización"]);
  });

  it("solo el pincel de formas tiene botón de más opciones", () => {
    render(<BrushLibrary />);
    expect(
      screen.getAllByRole("button", { name: /^Más opciones/ })
    ).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Más opciones de Formas" })
    ).toBeInTheDocument();
  });

  it("más opciones ofrece las cinco figuras, con la actual marcada", async () => {
    const user = userEvent.setup();
    render(<BrushLibrary />);
    await user.click(
      screen.getByRole("button", { name: "Más opciones de Formas" })
    );
    const options = screen.getAllByRole("menuitemradio");
    expect(options.map((option) => option.textContent)).toEqual([
      "Círculos",
      "Cuadrados",
      "Triángulos",
      "Estrellas",
      "Mezcla",
    ]);
    expect(
      screen.getByRole("menuitemradio", { name: "Círculos" })
    ).toHaveAttribute("aria-checked", "true");
  });

  it("elegir una figura la guarda y activa el pincel de formas", async () => {
    const user = userEvent.setup();
    render(<BrushLibrary />);
    expect(editorStore.getState().brush.presetId).toBe("pen");
    await user.click(
      screen.getByRole("button", { name: "Más opciones de Formas" })
    );
    await user.click(screen.getByRole("menuitemradio", { name: "Estrellas" }));

    const { brush } = editorStore.getState();
    expect(brush.shape).toBe("star");
    expect(brush.presetId).toBe("shapes");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.getByRole("button", { name: "Formas" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("las flechas cambian el tamaño de un pincel fino", async () => {
    const user = userEvent.setup();
    editorStore.getState().setBrushSize(5);
    render(<BrushLibrary />);
    const slider = screen.getByRole("slider", { name: "Tamaño" });
    slider.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(slider).toHaveAttribute("aria-valuetext", "7 px");
    await user.keyboard("{ArrowLeft}");
    expect(slider).toHaveAttribute("aria-valuetext", "6 px");
  });

  it("los sliders cambian los ajustes solo del pincel actual", async () => {
    const user = userEvent.setup();
    render(<BrushLibrary />);
    screen.getByRole("slider", { name: "Opacidad" }).focus();
    await user.keyboard("{Home}");
    screen.getByRole("slider", { name: "Estabilización" }).focus();
    await user.keyboard("{End}");
    const { settings } = editorStore.getState().brush;
    expect(settings.pen).toMatchObject({ opacity: 0.01, stabilizer: 1 });
    expect(settings.marker.opacity).toBe(1);
    expect(screen.getByRole("slider", { name: "Opacidad" })).toHaveAttribute(
      "aria-valuetext",
      "1 %"
    );
  });
});

describe("«Restablecer» en los ajustes del pincel", () => {
  beforeEach(() => {
    editorStore.setState({ ...createInitialState(), mode: "draw" });
  });

  it("tras confirmarlo, el pincel actual vuelve a sus ajustes de partida; los demás siguen igual", async () => {
    const user = userEvent.setup();
    const { setBrushPreset, setBrushSize } = editorStore.getState();
    setBrushPreset("marker");
    setBrushSize(90);
    setBrushPreset("chalk");
    render(<BrushLibrary />);
    const reset = screen.getByRole("button", { name: "Restablecer" });
    expect(reset).toBeDisabled();

    screen.getByRole("slider", { name: "Tamaño" }).focus();
    await user.keyboard("{End}");
    expect(editorStore.getState().brush.settings.chalk.size).toBe(200);
    await user.click(reset);
    await user.click(
      within(
        screen.getByRole("alertdialog", {
          name: "¿Restablecer los ajustes de Tiza?",
        })
      ).getByRole("button", { name: "Restablecer" })
    );

    const { settings } = editorStore.getState().brush;
    expect(settings.chalk).toEqual(getBrushPreset("chalk").defaults);
    expect(settings.marker.size).toBe(90);
    expect(reset).toBeDisabled();
  });
});

describe("vista previa de los pinceles", () => {
  it("es una curva en S dentro de la tarjeta, con presión que sube y baja", () => {
    const points = previewPoints();
    for (const { x, y } of points) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(PREVIEW_SIZE.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(PREVIEW_SIZE.height);
    }
    const pressures = points.map((p) => p.pressure);
    const middle = pressures[Math.floor(pressures.length / 2)];
    expect(middle).toBeGreaterThan(pressures[0]);
    expect(middle).toBeGreaterThan(pressures.at(-1)!);
  });

  it("reduce el tamaño para que quepa, conservando el orden", () => {
    const sizes = [1, 6, 16, 40, 120, 200].map(previewStrokeSize);
    for (let i = 1; i < sizes.length; i++) {
      expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
    }
    expect(sizes.at(-1)).toBeLessThan(PREVIEW_SIZE.height / 2);
  });

  it("usa los ajustes y el color del preset, con presión", () => {
    const stroke = previewStroke(
      "marker",
      { size: 40, opacity: 0.5, stabilizer: 0 },
      { r: 1, g: 2, b: 3, a: 1 }
    );
    expect(stroke).toMatchObject({
      brush: "marker",
      opacity: 0.5,
      hasPressure: true,
      color: { r: 1, g: 2, b: 3 },
    });
  });

  it("la del pincel de formas usa la figura elegida", () => {
    const stroke = previewStroke(
      "shapes",
      { size: 40, opacity: 1, stabilizer: 0 },
      { r: 0, g: 0, b: 0, a: 1 },
      "star"
    );
    expect(stroke.shape).toBe("star");
  });
});

describe("selector de modo", () => {
  it("con isIconOnly muestra solo los iconos y conserva el nombre accesible", () => {
    render(<ModeSwitcher isIconOnly />);
    const group = screen.getByRole("radiogroup", { name: "Modo" });
    expect(within(group).getByRole("radio", { name: "Dibujar" })).toBeVisible();
    expect(within(group).getByRole("radio", { name: "Texto" })).toBeVisible();
    // Sin el texto dentro del botón: solo está el `aria-label`.
    expect(group.querySelector("span")).toBeNull();
  });

  it("sin isIconOnly muestra el texto de cada modo", () => {
    render(<ModeSwitcher />);
    expect(screen.getByText("Dibujar")).toBeInTheDocument();
    expect(screen.getByText("Texto")).toBeInTheDocument();
  });

  describe("«Texto» agrega un texto", () => {
    beforeEach(() => {
      editorStore.setState({ ...createInitialState(), mode: "draw" });
      viewStore.setState({
        stageSize: { width: 400, height: 800 },
        insets: NO_INSETS,
        view: { x: 0, y: 0, scale: 0.5 },
      });
    });

    it("desde Dibujar pasa a Texto y abre el editor de un texto nuevo; ya en Texto, agrega otro", async () => {
      const user = userEvent.setup();
      render(<ModeSwitcher />);
      const text = screen.getByRole("radio", { name: "Texto" });

      await user.click(text);
      const first = editorStore.getState();
      expect(first.mode).toBe("text");
      expect(first.log).toHaveLength(1);
      expect(first.editingTextId).toBe(selectElements(first)[0].id);

      first.stopTextEditing();
      await user.click(text);
      const second = editorStore.getState();
      expect(second.log).toHaveLength(2);
      expect(second.editingTextId).toBe(selectElements(second)[1].id);
    });

    const renderWithEditor = () => {
      render(
        <>
          <TextEditorOverlay />
          <ModeSwitcher />
        </>
      );
      return screen.getByRole("radio", { name: "Texto" });
    };

    it("mientras se escribe no agrega otro: guarda lo escrito y termina", async () => {
      const user = userEvent.setup();
      const text = renderWithEditor();
      await user.click(text);
      await user.type(screen.getByRole("textbox", { name: "Texto" }), "Hola");

      await user.click(text);
      const elements = selectElements(editorStore.getState());
      expect(elements).toHaveLength(1);
      expect(elements[0]).toMatchObject({ text: "Hola" });
    });

    it("con el texto nuevo aún vacío, tampoco: se descarta y no queda ninguno", async () => {
      const user = userEvent.setup();
      const text = renderWithEditor();
      await user.click(text);

      // Al apretar, el editor pierde el foco y descarta el texto vacío antes
      // del clic: aun así, se estaba escribiendo.
      await user.click(text);
      const state = editorStore.getState();
      expect(state.log).toHaveLength(0);
      expect(state.editingTextId).toBeNull();
    });

    it("mientras se escribe, «Dibujar» pasa a Dibujar ya al apretar", async () => {
      const user = userEvent.setup();
      const text = renderWithEditor();
      await user.click(text);

      // Sin soltar. Si esperase al clic, el texto vacío se descartaría al
      // apretar y, hasta soltar, se quedaría en Texto sin barra.
      await user.pointer({
        keys: "[MouseLeft>]",
        target: screen.getByRole("radio", { name: "Dibujar" }),
      });
      const state = editorStore.getState();
      expect(state.mode).toBe("draw");
      expect(state.log).toHaveLength(0);

      await user.pointer({ keys: "[/MouseLeft]" });
      expect(editorStore.getState().mode).toBe("draw");
    });
  });
});
