import type { ReactElement } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import {
  MAX_GOOEY_TEXTS,
  type Rgba,
  type TextBackground,
  type TextDesign,
  type TextElement,
} from "../../editor/model/types";
import {
  createInitialState,
  editorStore,
} from "../../editor/store/editorStore";
import { setTextBoxMeasurer } from "../../editor/stage/editTextStyle";
import {
  selectElements,
  selectIsSelectedAtBack,
  selectIsSelectedAtFront,
  selectSelectedText,
} from "../../editor/store/selectors";
import ElementActions from "./components/ElementActions/ElementActions";
import FontPicker from "./components/FontPicker/FontPicker";
import TextPanel from "./components/TextPanel/TextPanel";
import { Toolbar } from "../../components/ui/Toolbar";
import { TooltipProvider } from "../../components/ui/Tooltip";
import { GRADIENT_STOPS_HINT } from "../../components/ui/GradientStopsBar";
import AddTextButton from "./components/AddTextButton/AddTextButton";
import TextRow from "./components/TextRow/TextRow";
import TextToolbar from "./components/TextToolbar/TextToolbar";
import TextStylePanel from "./components/TextStylePanel/TextStylePanel";
import { fakeMeasureTextBox } from "../../test/fakeTextMeasure";
import { mockMediaQueries } from "../../test/media";
import { TOUCH_QUERY } from "../../lib/isTouchDevice";
import { DEFAULT_TEXT_GRADIENT } from "./constants/textGradientPresets";
import { NARROW_TOOLBAR_QUERY } from "./constants/textToolbar";
import {
  GOOEY_ENABLED_MESSAGE,
  GOOEY_NEEDS_BOX_MESSAGE,
  GOOEY_NOT_WITH_BLUR_MESSAGE,
  gooeyLimitMessage,
  GOOEY_UNSUPPORTED_MESSAGE,
} from "./constants/gooey";
import { FILTERS_UNSUPPORTED_MESSAGE } from "./constants/textFilters";
import {
  BLUR_NEEDS_BOX_MESSAGE,
  BLUR_NOT_WITH_GOOEY_MESSAGE,
} from "./constants/boxBlur";
import { toastStore } from "../../components/ui/Toast/toastStore";
import {
  paintedBoxColor,
  paintedTextColor,
} from "../../editor/elements/boxTextColor";
import { partnerColor } from "../../editor/elements/partnerColor";
import {
  boxColorPatch,
  mainTextColor,
  withTextDesign,
} from "../../editor/elements/textDesign";
import { withPaintedBoxColor } from "./utils/boxColor";
import {
  DEFAULT_TEXT_ANIMATION,
  FIXED_GOOEY_BOX_MESSAGE,
} from "./constants/textAnimations";
import { textRowStore } from "./stores/textRowStore";
import { startingTextStyle } from "./utils/startingTextStyle";
import { canPaintGooey } from "../../editor/engine/gooey/gooeyWebGl";

// Como en la app (`App`): el icono de ayuda de «Color propio» (`InfoTooltip`)
// necesita el proveedor de tooltips.
const renderWithTooltips = (ui: ReactElement) =>
  render(ui, { wrapper: TooltipProvider });

// Los botones de la barra solo funcionan dentro de una Toolbar, como en la app.
const renderInToolbar = (ui: ReactElement) =>
  renderWithTooltips(<Toolbar label="Herramientas de texto">{ui}</Toolbar>);

/** La barra con sus filas encima, como en `FooterToolbar`. */
const renderWithRows = () =>
  renderWithTooltips(
    <>
      <TextRow />
      <Toolbar label="Herramientas de texto">
        <TextToolbar />
      </Toolbar>
    </>
  );

// Las fuentes no se descargan en los tests.
// jsdom no tiene WebGL: cada test dice si el navegador puede pintar el
// fondo líquido (lo que se pinta se comprueba en el e2e).
vi.mock("../../editor/engine/gooey/gooeyWebGl", () => ({
  canPaintGooey: vi.fn(() => true),
  paintGooeyScene: vi.fn(() => false),
}));

vi.mock("../../editor/elements/fontLoader", () => ({
  ensureFont: vi.fn().mockResolvedValue(true),
  isFontReady: () => true,
}));

// Medir un texto que entra necesita un lienzo: todos tardan lo mismo.
vi.mock("../../editor/elements/textAnimation/entranceEnd", () => ({
  textEntranceTiming: () => ({ arrivedAt: 2.6, endsAt: 3 }),
  textEntranceEnd: () => 3,
  lastEntranceEnd: () => 3,
}));

// Konva no puede crear un lienzo en jsdom: la vista previa se sustituye por un
// marcador (lo que dibuja se comprueba en el e2e).
vi.mock("./components/TextPreview/TextPreview", async () => {
  const { createElement } = await import("react");
  return {
    default: () =>
      createElement("div", {
        role: "img",
        "aria-label": "Vista previa del texto",
      }),
  };
});

const text = () => selectSelectedText(editorStore.getState()) as TextElement;

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
/** Uno de los colores rápidos (#ff3b60). */
const RED: Rgba = { r: 255, g: 59, b: 96, a: 1 };

const setDesign = (design: TextDesign, mainColor: Rgba) =>
  editorStore
    .getState()
    .editElement(text().id, withTextDesign(text(), design, mainColor));

/** Otro texto, seleccionado y con caja. */
const addTextWithBox = (background: Partial<TextBackground> = {}) => {
  const { addText, editElement } = editorStore.getState();
  const id = addText({ x: 10, y: 10 }, 100);
  setDesign("coloredBox", BLACK);
  editElement(id, { background: { ...text().background, ...background } });
};

beforeEach(() => {
  textRowStore.setState({ openRow: null });
  // Konva no puede medir texto en jsdom: el tamaño de la caja es de mentira (el
  // real se comprueba en el e2e).
  setTextBoxMeasurer(fakeMeasureTextBox);
  editorStore.setState({ ...createInitialState(), mode: "text" });
  editorStore.getState().addText({ x: 0, y: 0 }, 100);
});

describe("FontPicker", () => {
  it("muestra cada fuente en su tipo, marca la actual y la cambia", async () => {
    const { rerender } = render(<FontPicker text={text()} />);
    expect(screen.getByRole("radio", { name: "Sistema" })).toBeInTheDocument();
    const pacifico = screen.getByRole("radio", { name: "Pacifico" });
    expect(pacifico.style.fontFamily).toContain("Pacifico");

    await userEvent.click(pacifico);
    expect(text().fontId).toBe("pacifico");
    rerender(<FontPicker text={text()} />);
    expect(screen.getByRole("radio", { name: "Pacifico" })).toBeChecked();
  });

  it("con el teclado, Tab entra en la fuente elegida y las flechas van como se ve", async () => {
    const user = userEvent.setup();
    render(<FontPicker text={text()} />);
    await user.tab();
    expect(screen.getByRole("radio", { name: "Sistema" })).toHaveFocus();
    // Dos filas por columnas: Sistema y Caveat, Raleway y Rubik…
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Raleway" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Rubik" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(text().fontId).toBe("rubik");
  });
});

describe("TextPanel", () => {
  it("junta fuente y estilo: vista previa arriba, fuentes y la sección «Estilo»; grosor y alineación ya no están", () => {
    renderWithTooltips(<TextPanel text={text()} />);
    const preview = screen.getByRole("img", { name: "Vista previa del texto" });
    const fonts = screen.getByRole("radiogroup", { name: "Fuentes" });
    expect(
      preview.compareDocumentPosition(fonts) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(fonts).toBeVisible();
    // Son botones de la barra (TextToolbar), no segmentos del panel.
    expect(screen.queryByRole("radiogroup", { name: "Grosor" })).toBeNull();
    expect(screen.queryByRole("radiogroup", { name: "Alineación" })).toBeNull();
    const style = screen.getByRole("region", { name: "Estilo" });
    for (const spacing of ["Interlineado", "Interletrado"]) {
      expect(
        within(style).getByRole("slider", { name: spacing })
      ).toBeVisible();
    }
    for (const effect of [
      "Color propio",
      "Degradado",
      "Contorno",
      "Sombra",
      "Caja de fondo",
    ]) {
      expect(
        within(style).getByRole("checkbox", { name: effect })
      ).toBeVisible();
    }
  });
});

describe("TextStylePanel", () => {
  it("«Animación» empieza con Pop, dice cuánto tarda y cambia cómo entra; elegir lo suyo en «Entra por» la deja como venía", async () => {
    const user = userEvent.setup();
    act(() => editorStore.getState().editElement(text().id, { text: "Hola" }));
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const section = () =>
      within(screen.getByRole("region", { name: "Animación" }));
    const choose = async (option: string) => {
      await user.click(section().getByRole("radio", { name: option }));
      rerender(<TextStylePanel text={text()} />);
    };
    await user.click(section().getByRole("checkbox"));
    rerender(<TextStylePanel text={text()} />);
    expect(text().animation).toEqual(DEFAULT_TEXT_ANIMATION);
    expect(section().getByRole("status")).toHaveTextContent(
      "Pop entra en 2,6 s"
    );

    await choose("Rápida");
    await choose("Letras");
    await choose("Sin máximo");
    expect(text().animation).toEqual({
      ...DEFAULT_TEXT_ANIMATION,
      speed: "fast",
      unit: "letter",
      maxSeconds: null,
    });
    await choose("Palabras");
    expect(text().animation?.unit).toBeNull();
  });

  it("en «Animación», «Caja» solo sale si el texto tiene; con «Fondo líquido» se queda fija y dice por qué", async () => {
    const user = userEvent.setup();
    const { editElement } = editorStore.getState();
    act(() => editElement(text().id, { animation: DEFAULT_TEXT_ANIMATION }));
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const box = () => screen.queryByRole("radiogroup", { name: "Caja" });
    expect(box()).toBeNull();

    act(() => setDesign("coloredBox", BLACK));
    rerender(<TextStylePanel text={text()} />);
    const growing = () =>
      screen.getByRole("radio", { name: "Crece con el texto" });
    await user.click(growing());
    rerender(<TextStylePanel text={text()} />);
    expect(text().animation?.hasGrowingBox).toBe(true);
    expect(growing()).toBeChecked();

    act(() =>
      editElement(text().id, {
        background: { ...text().background, isGooey: true },
      })
    );
    rerender(<TextStylePanel text={text()} />);
    expect(growing()).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Fija" })).toBeChecked();
    expect(screen.getByText(FIXED_GOOEY_BOX_MESSAGE)).toBeVisible();
  });

  it("«Fondo desenfocado» muestra su intensidad al activarlo; sin caja de fondo, la casilla está desactivada y dice por qué", async () => {
    const user = userEvent.setup();
    setDesign("coloredBox", BLACK);
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const section = () =>
      within(screen.getByRole("region", { name: "Fondo desenfocado" }));
    const checkbox = () => section().getByRole("checkbox");
    expect(section().queryByRole("slider")).toBeNull();

    await user.click(checkbox());
    rerender(<TextStylePanel text={text()} />);
    expect(text().background.isBlurred).toBe(true);
    const intensity = section().getByRole("slider", { name: "Intensidad" });
    const before = text().background.blur;
    intensity.focus();
    await user.keyboard("{ArrowRight}");
    expect(text().background.blur).toBeCloseTo(before + 0.01);

    act(() => {
      editorStore.getState().editElement(text().id, {
        background: { ...text().background, isEnabled: false },
      });
    });
    rerender(<TextStylePanel text={text()} />);
    expect(checkbox()).toBeDisabled();
    expect(checkbox()).not.toBeChecked();
    expect(checkbox()).toHaveAccessibleDescription(BLUR_NEEDS_BOX_MESSAGE);
    expect(section().queryByRole("slider")).toBeNull();
  });

  it("el icono de ayuda de «Color del contorno» explica el cambio automático sin abrir el selector", async () => {
    const user = userEvent.setup();
    act(() => {
      editorStore.getState().editElement(text().id, {
        stroke: { ...text().stroke, isEnabled: true },
      });
    });
    renderWithTooltips(<TextStylePanel text={text()} />);

    await user.click(
      screen.getByRole("button", { name: "Sobre Color del contorno" })
    );
    expect(
      (await screen.findAllByText(/cambia solo al cambiar el texto/)).length
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("dialog", { name: "Color del contorno" })
    ).toBeNull();
  });

  it("«Contraste automático» empieza marcado; elegir un color lo desmarca, y al desmarcarlo sale el último elegido", async () => {
    const user = userEvent.setup();
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const green = { r: 0, g: 255, b: 0, a: 1 };
    act(() => {
      editorStore.getState().editElement(text().id, {
        stroke: { ...text().stroke, isEnabled: true },
      });
    });
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const refresh = () => rerender(<TextStylePanel text={text()} />);
    const autoContrast = () =>
      screen.getByRole("checkbox", { name: "Contraste automático" });
    expect(autoContrast()).toBeChecked();

    // La primera vez, desmarcarla fija el color que ya se ve: nada cambia.
    await user.click(autoContrast());
    expect(text().stroke.customColor).toEqual(black);
    refresh();
    await user.click(autoContrast());
    expect(text().stroke.customColor).toBeNull();
    refresh();

    // Elegir un color la desmarca.
    await user.click(
      screen.getByRole("button", { name: "Color del contorno" })
    );
    const picker = await screen.findByRole("dialog", {
      name: "Color del contorno",
    });
    fireEvent.change(within(picker).getByLabelText("Hex"), {
      target: { value: "00ff00" },
    });
    expect(text().stroke.customColor).toEqual(green);
    refresh();
    expect(autoContrast()).not.toBeChecked();

    // Marcarla vuelve al automático; desmarcarla, al verde elegido.
    await user.click(autoContrast());
    expect(text().stroke.customColor).toBeNull();
    refresh();
    await user.click(autoContrast());
    expect(text().stroke.customColor).toEqual(green);
  });

  it("en «Caja de fondo», «Color de la caja» cambia su color y el del texto, que se lee sobre ella, en un solo paso", async () => {
    const user = userEvent.setup();
    setDesign("coloredBox", BLACK);
    renderWithTooltips(<TextStylePanel text={text()} />);
    const pastBefore = editorStore.getState().past.length;

    await user.click(screen.getByRole("button", { name: "Color de la caja" }));
    const picker = await screen.findByRole("dialog", {
      name: "Color de la caja",
    });
    await user.click(
      within(picker).getByRole("button", { name: "Color #ffffff" })
    );
    expect(text().background.color).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(text().color).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);
  });

  it("en «Caja de fondo» se elige dónde va el color principal, como con «Diseño», en un solo paso; sin caja no sale", async () => {
    const user = userEvent.setup();
    setDesign("textOnly", RED);
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const refresh = () => rerender(<TextStylePanel text={text()} />);
    expect(screen.queryByRole("radiogroup", { name: "Diseño" })).toBeNull();

    await user.click(screen.getByRole("checkbox", { name: "Caja de fondo" }));
    refresh();
    expect(
      screen.getByRole("radio", { name: "Color principal en la caja" })
    ).toBeChecked();
    const pastBefore = editorStore.getState().past.length;

    await user.click(
      screen.getByRole("radio", { name: "Color principal en las letras" })
    );
    refresh();
    expect(
      screen.getByRole("radio", { name: "Color principal en las letras" })
    ).toBeChecked();
    expect(paintedTextColor(text())).toEqual(RED);
    expect(paintedBoxColor(text().background)).toEqual(partnerColor(RED));
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);
  });

  it("activar el contorno muestra sus ajustes; el grosor es un solo paso del historial", async () => {
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    expect(screen.queryByRole("slider", { name: "Grosor" })).toBeNull();

    await userEvent.click(screen.getByRole("checkbox", { name: "Contorno" }));
    expect(text().stroke.isEnabled).toBe(true);
    rerender(<TextStylePanel text={text()} />);

    const pastBefore = editorStore.getState().past.length;
    const widthBefore = text().stroke.width;
    screen.getByRole("slider", { name: "Grosor" }).focus();
    for (let step = 0; step < 3; step++) {
      await userEvent.keyboard("{ArrowRight}");
      rerender(<TextStylePanel text={text()} />);
    }
    expect(text().stroke.width).toBeCloseTo(widthBefore + 0.03);
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);
  });

  it("caja de fondo: viene desactivada, se activa, se cambia el margen y se desactiva", async () => {
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const toggle = screen.getByRole("checkbox", { name: "Caja de fondo" });
    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    rerender(<TextStylePanel text={text()} />);
    screen.getByRole("slider", { name: "Margen" }).focus();
    await userEvent.keyboard("{End}");
    expect(text().background).toMatchObject({ isEnabled: true, padding: 0.75 });

    // El margen va del 15 % al 75 %, y las esquinas, desde el 10 %.
    rerender(<TextStylePanel text={text()} />);
    await userEvent.keyboard("{Home}");
    expect(text().background.padding).toBe(0.15);
    rerender(<TextStylePanel text={text()} />);
    screen.getByRole("slider", { name: "Esquinas" }).focus();
    await userEvent.keyboard("{Home}");
    expect(text().background.radius).toBe(0.1);

    rerender(<TextStylePanel text={text()} />);
    await userEvent.click(toggle);
    expect(text().background.isEnabled).toBe(false);
  });

  it("caja de fondo: el margen y activarla o quitarla no mueven el centro del texto, y cada ajuste del slider es un solo paso", async () => {
    setDesign("coloredBox", BLACK);
    editorStore.getState().editElement(text().id, { text: "Hola" });
    const centerX = () => text().x + fakeMeasureTextBox(text()).width / 2;
    const before = centerX();
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);

    const pastBefore = editorStore.getState().past.length;
    screen.getByRole("slider", { name: "Margen" }).focus();
    await userEvent.keyboard("{End}");
    expect(text().background.padding).toBe(0.75);
    // El margen creció: la esquina se movió hacia la izquierda.
    expect(text().x).toBeLessThan(0);
    expect(centerX()).toBeCloseTo(before);
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);

    rerender(<TextStylePanel text={text()} />);
    await userEvent.click(
      screen.getByRole("checkbox", { name: "Caja de fondo" })
    );
    expect(text().background.isEnabled).toBe(false);
    expect(centerX()).toBeCloseTo(before);
  });

  it("degradado: activarlo, cambiar la forma y recuperarlo al reactivarlo", async () => {
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const toggle = screen.getByRole("checkbox", { name: "Degradado" });
    expect(text().gradient).toBeNull();

    await userEvent.click(toggle);
    expect(text().gradient).toEqual(DEFAULT_TEXT_GRADIENT);
    rerender(<TextStylePanel text={text()} />);

    // Solo lineal y radial: el texto no admite cónico.
    const shapes = screen.getByRole("radiogroup", {
      name: "Forma del degradado",
    });
    expect(within(shapes).getAllByRole("radio")).toHaveLength(2);
    await userEvent.click(screen.getByRole("radio", { name: "Radial" }));
    expect(text().gradient?.type).toBe("radial");
    rerender(<TextStylePanel text={text()} />);
    // Radial: no hay ángulo.
    expect(screen.queryByRole("slider", { name: "Ángulo" })).toBeNull();

    await userEvent.click(toggle);
    expect(text().gradient).toBeNull();
    rerender(<TextStylePanel text={text()} />);
    await userEvent.click(toggle);
    expect(text().gradient?.type).toBe("radial");
  });

  it("color propio: se pinta en lugar del automático, la caja ya no lo cambia y al quitarlo vuelve el que toca", async () => {
    const user = userEvent.setup();
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const pink = { r: 255, g: 59, b: 96, a: 1 };
    setDesign("coloredBox", black);
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const refresh = () => rerender(<TextStylePanel text={text()} />);
    const toggle = screen.getByRole("checkbox", { name: "Color propio" });
    // El icono de ayuda va junto a la casilla, sin marcarla al tocarlo.
    await user.click(
      screen.getByRole("button", { name: "Sobre Color propio" })
    );
    expect(toggle).not.toBeChecked();

    // Al activarlo sale el color que ya se ve (blanco, sobre la caja negra):
    // nada cambia todavía.
    await user.click(toggle);
    expect(text().customColor).toEqual(white);
    refresh();
    await user.click(screen.getByRole("button", { name: "Color del texto" }));
    const picker = await screen.findByRole("dialog", {
      name: "Color del texto",
    });
    await user.click(
      within(picker).getByRole("button", { name: "Color #ff3b60" })
    );
    expect(paintedTextColor(text())).toEqual(pink);

    // Una caja clara cambia el color automático, pero se sigue viendo el propio.
    act(() => {
      const { id, background } = text();
      editorStore
        .getState()
        .editElement(
          id,
          boxColorPatch(text(), { ...background, color: white })
        );
    });
    expect(paintedTextColor(text())).toEqual(pink);

    // Al quitarlo, vuelve el automático de esa caja; al reactivarlo, el último.
    refresh();
    await user.click(toggle);
    expect(text().customColor).toBeNull();
    expect(paintedTextColor(text())).toEqual(black);
    refresh();
    await user.click(toggle);
    expect(paintedTextColor(text())).toEqual(pink);
  });

  it("«Color propio» y «Degradado» van en un grupo: empiezan sin marcar y marcar uno desmarca el otro, en un solo paso", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const refresh = () => rerender(<TextStylePanel text={text()} />);
    const group = screen.getByRole("group", { name: "Relleno del texto" });
    const customColor = within(group).getByRole("checkbox", {
      name: "Color propio",
    });
    const gradient = within(group).getByRole("checkbox", {
      name: "Degradado",
    });
    expect(customColor).not.toBeChecked();
    expect(gradient).not.toBeChecked();

    await user.click(customColor);
    refresh();
    expect(customColor).toBeChecked();

    const pastBefore = editorStore.getState().past.length;
    await user.click(gradient);
    refresh();
    expect(gradient).toBeChecked();
    expect(customColor).not.toBeChecked();
    expect(text().customColor).toBeNull();
    expect(text().gradient).toEqual(DEFAULT_TEXT_GRADIENT);
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);

    // Desmarcar el activado deja los dos sin marcar.
    await user.click(gradient);
    refresh();
    expect(gradient).not.toBeChecked();
    expect(customColor).not.toBeChecked();
    expect(text().gradient).toBeNull();
  });

  it("degradado: lo cambiado fuera del panel (Deshacer) se conserva al desactivarlo y reactivarlo", async () => {
    editorStore.getState().editElement(text().id, {
      gradient: DEFAULT_TEXT_GRADIENT,
    });
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    editorStore.getState().editElement(text().id, {
      gradient: { ...DEFAULT_TEXT_GRADIENT, type: "radial" },
    });
    rerender(<TextStylePanel text={text()} />);

    const toggle = screen.getByRole("checkbox", { name: "Degradado" });
    await userEvent.click(toggle);
    expect(text().gradient).toBeNull();
    rerender(<TextStylePanel text={text()} />);
    await userEvent.click(toggle);
    expect(text().gradient?.type).toBe("radial");
  });

  it("degradado: girar el dial con el teclado es un solo paso del historial", async () => {
    editorStore.getState().editElement(text().id, {
      gradient: { ...DEFAULT_TEXT_GRADIENT, type: "linear", angle: 90 },
    });
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    const pastBefore = editorStore.getState().past.length;

    screen.getByRole("slider", { name: "Ángulo" }).focus();
    for (let step = 0; step < 3; step++) {
      await userEvent.keyboard("{ArrowRight}");
      // En la app, el panel se vuelve a renderizar con el texto del store.
      rerender(<TextStylePanel text={text()} />);
    }
    expect(text().gradient?.angle).toBe(93);
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);
  });

  it("degradado: como en «Fondo», tocar una parada abre su color en un globo, que cambia esa parada", async () => {
    editorStore.getState().editElement(text().id, {
      gradient: DEFAULT_TEXT_GRADIENT,
    });
    const { rerender } = renderWithTooltips(<TextStylePanel text={text()} />);
    // Ya no hay un botón aparte: la ayuda explica que se toca la parada.
    expect(
      screen.queryByRole("button", { name: /^Color de la parada/ })
    ).toBeNull();
    const hint = screen.getByText(GRADIENT_STOPS_HINT);
    const stop = screen.getByRole("slider", { name: "Parada 2" });
    expect(
      hint.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    await userEvent.click(stop);
    const popover = screen.getByRole("dialog", {
      name: "Color de la parada 2",
    });
    fireEvent.change(within(popover).getByLabelText("Hex"), {
      target: { value: "00ff00" },
    });
    expect(text().gradient?.stops[1].color).toEqual({
      r: 0,
      g: 255,
      b: 0,
      a: DEFAULT_TEXT_GRADIENT.stops[1].color.a,
    });
    rerender(<TextStylePanel text={text()} />);
    expect(
      screen.getByRole("dialog", { name: "Color de la parada 2" })
    ).toBeVisible();
  });

  it("degradado: un preset reemplaza las paradas", async () => {
    editorStore.getState().editElement(text().id, {
      gradient: DEFAULT_TEXT_GRADIENT,
    });
    renderWithTooltips(<TextStylePanel text={text()} />);
    const presets = screen.getByRole("group", { name: "Degradados" });
    // Sin cónicos ni la viñeta.
    expect(
      Array.from(presets.querySelectorAll("button")).map(
        (button) => button.title
      )
    ).not.toContain("Arcoíris");
    await userEvent.click(screen.getByRole("button", { name: "Océano" }));
    expect(text().gradient?.stops[0].color).toEqual({
      r: 33,
      g: 147,
      b: 176,
      a: 1,
    });
  });
});

describe("TextToolbar", () => {
  // Los tests de pantalla estrecha no deben dejar su matchMedia a los demás.
  afterEach(() => mockMediaQueries(() => false));

  it("el grosor es un botón de icono: «Normal» al empezar y cada clic alterna con «Negrita»", async () => {
    const user = userEvent.setup();
    renderInToolbar(<TextToolbar />);
    expect(text().fontWeight).toBe(500);
    const weight = () => screen.getByRole("button", { name: /^Grosor:/ });
    // Es un icono (la «B»): el estado está en su nombre y en el atributo que
    // pone el grosor del trazo.
    expect(weight()).toHaveAccessibleName("Grosor: Normal");
    expect(weight()).toHaveAttribute("data-weight", "normal");
    expect(weight()).toHaveTextContent("");

    await user.click(weight());
    expect(text().fontWeight).toBe(900);
    expect(weight()).toHaveAccessibleName("Grosor: Negrita");
    expect(weight()).toHaveAttribute("data-weight", "bold");

    await user.click(weight());
    expect(text().fontWeight).toBe(500);
    expect(weight()).toHaveAccessibleName("Grosor: Normal");
    expect(weight()).toHaveAttribute("data-weight", "normal");
  });

  it("al pasar a «Negrita», el texto crece hacia los dos lados: su centro no se mueve", async () => {
    const user = userEvent.setup();
    editorStore.getState().editElement(text().id, { text: "Hola" });
    const centerX = () => text().x + fakeMeasureTextBox(text()).width / 2;
    const before = centerX();
    renderInToolbar(<TextToolbar />);

    await user.click(screen.getByRole("button", { name: /^Grosor:/ }));
    expect(text().fontWeight).toBe(900);
    // El texto nuevo estaba en x = 0: ensanchó hacia la izquierda también.
    expect(text().x).toBeLessThan(0);
    expect(centerX()).toBeCloseTo(before);
  });

  it("la alineación es un botón: empieza centrada y cada clic pasa a izquierda, derecha y de nuevo al centro", async () => {
    const user = userEvent.setup();
    renderInToolbar(<TextToolbar />);
    expect(text().align).toBe("center");
    const alignment = () =>
      screen.getByRole("button", { name: /^Alineación:/ });
    expect(alignment()).toHaveAccessibleName("Alineación: centrado");

    for (const [name, align] of [
      ["Alineación: a la izquierda", "left"],
      ["Alineación: a la derecha", "right"],
      ["Alineación: centrado", "center"],
    ] as const) {
      await user.click(alignment());
      expect(text().align).toBe(align);
      expect(alignment()).toHaveAccessibleName(name);
    }
  });

  it("«Contorno» es un interruptor: pone y quita el contorno sin perder su color ni su grosor", async () => {
    const user = userEvent.setup();
    renderInToolbar(<TextToolbar />);
    const { customColor, width } = text().stroke;
    const toggle = screen.getByRole("button", { name: "Contorno" });
    expect(text().stroke.isEnabled).toBe(false);
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    await user.click(toggle);
    expect(text().stroke).toEqual({ isEnabled: true, customColor, width });
    expect(toggle).toHaveAttribute("aria-pressed", "true");

    const pastBefore = editorStore.getState().past.length;
    await user.click(toggle);
    expect(text().stroke).toEqual({ isEnabled: false, customColor, width });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);
  });

  it("«Sombra» es un interruptor: pone y quita la sombra sin perder su color ni sus medidas", async () => {
    const user = userEvent.setup();
    renderInToolbar(<TextToolbar />);
    const { color, blur, offset } = text().shadow;
    const toggle = screen.getByRole("button", { name: "Sombra" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");

    const pastBefore = editorStore.getState().past.length;
    await user.click(toggle);
    expect(text().shadow).toEqual({ isEnabled: true, color, blur, offset });
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);

    await user.click(toggle);
    expect(text().shadow).toEqual({ isEnabled: false, color, blur, offset });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  it("grosor y alineación son un solo paso del historial cada uno", async () => {
    const user = userEvent.setup();
    renderInToolbar(<TextToolbar />);
    const pastBefore = editorStore.getState().past.length;
    await user.click(screen.getByRole("button", { name: /^Grosor:/ }));
    await user.click(screen.getByRole("button", { name: /^Alineación:/ }));
    expect(editorStore.getState().past.length).toBe(pastBefore + 2);
  });

  it("«Agregar texto» agrega otro texto y abre su editor", async () => {
    const user = userEvent.setup();
    renderWithTooltips(<AddTextButton />);
    const firstId = text().id;

    await user.click(screen.getByRole("button", { name: "Agregar texto" }));
    const elements = selectElements(editorStore.getState());
    expect(elements).toHaveLength(2);
    expect(text().id).not.toBe(firstId);
    expect(editorStore.getState().editingTextId).toBe(text().id);
  });

  it("mientras se escribe, «Agregar texto» no agrega otro, como «Texto» de la cabecera", async () => {
    const user = userEvent.setup();
    editorStore.getState().startTextEditing(text().id);
    renderWithTooltips(<AddTextButton />);

    await user.click(screen.getByRole("button", { name: "Agregar texto" }));
    expect(selectElements(editorStore.getState())).toHaveLength(1);
  });

  it("grosor, alineación, contorno y sombra van juntos en el grupo «Estilo del texto»", () => {
    renderInToolbar(<TextToolbar />);
    const group = screen.getByRole("group", { name: "Estilo del texto" });
    const names = within(group)
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));
    expect(names).toEqual([
      "Grosor: Normal",
      expect.stringMatching(/^Alineación:/),
      "Contorno",
      "Sombra",
    ]);
  });

  it("sin texto seleccionado no muestra ningún botón, como el slider de tamaño", () => {
    editorStore.getState().selectElement(null);
    renderInToolbar(<TextToolbar />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("el engranaje va al final y abre «Fuente y estilo»", async () => {
    const user = userEvent.setup();
    renderInToolbar(<TextToolbar />);
    const settings = screen.getByRole("button", { name: "Fuente y estilo" });
    expect(screen.getAllByRole("button").at(-1)).toBe(settings);

    await user.click(settings);
    expect(
      await screen.findByRole("dialog", { name: "Fuente y estilo" })
    ).toBeVisible();
  });

  it("«Restablecer» del panel pregunta y deja la fuente y el estilo como en un texto nuevo, en un solo paso; lo que no está en el panel no cambia", async () => {
    const user = userEvent.setup();
    const { editElement, undo } = editorStore.getState();
    const start = text();
    renderInToolbar(<TextToolbar />);
    await user.click(screen.getByRole("button", { name: "Fuente y estilo" }));
    const panel = await screen.findByRole("dialog", {
      name: "Fuente y estilo",
    });
    const resetButton = within(panel).getByRole("button", {
      name: "Restablecer",
    });
    const reset = async (answer: "Cancelar" | "Restablecer") => {
      await user.click(resetButton);
      const confirm = screen.getByRole("alertdialog", {
        name: "¿Restablecer los ajustes del panel?",
      });
      await user.click(within(confirm).getByRole("button", { name: answer }));
    };
    expect(resetButton).toBeDisabled();

    // El grosor, la alineación, el tamaño y «Fondo líquido» no están en el
    // panel: con ellos cambiados sigue sin haber nada que restablecer.
    const keptStyle = {
      fontWeight: 900,
      align: "left",
      fontSize: 60,
    } as const;
    act(() => {
      editElement(text().id, {
        ...keptStyle,
        background: { ...start.background, isGooey: true },
      });
    });
    expect(resetButton).toBeDisabled();

    act(() => {
      editElement(text().id, {
        fontId: "pacifico",
        lineHeight: 1.8,
        letterSpacing: 0.2,
        gradient: {
          ...DEFAULT_TEXT_GRADIENT,
          stops: [...DEFAULT_TEXT_GRADIENT.stops].reverse(),
        },
        stroke: { ...start.stroke, isEnabled: true, width: 0.2 },
        shadow: { ...start.shadow, isEnabled: true },
        // Caja blanca: el texto automático pasa a negro.
        background: {
          ...text().background,
          color: { r: 255, g: 255, b: 255, a: 1 },
          padding: 0.6,
        },
      });
    });
    const changed = text();
    const pastBefore = editorStore.getState().past.length;
    await reset("Cancelar");
    expect(text()).toBe(changed);

    await reset("Restablecer");
    expect(text()).toEqual({
      ...start,
      ...keptStyle,
      background: { ...start.background, isGooey: true },
      x: expect.any(Number) as number,
      y: expect.any(Number) as number,
    });
    expect(resetButton).toBeDisabled();
    expect(editorStore.getState().past.length).toBe(pastBefore + 1);

    // El panel olvida el degradado de antes: vuelve a salir el de partida.
    await user.click(
      within(panel).getByRole("checkbox", { name: "Degradado" })
    );
    expect(text().gradient).toEqual(DEFAULT_TEXT_GRADIENT);

    act(() => {
      undo();
      undo();
    });
    expect(text()).toEqual(changed);
  });

  it("«Restablecer» no cuenta lo elegido en la barra: ni lo activa ni se pierde", async () => {
    const user = userEvent.setup();
    renderWithRows();
    // Todo lo que también está en el panel, desde la barra. (La fuente, desde
    // la fila: ver `FontRow`.)
    await user.click(screen.getByRole("button", { name: "Contorno" }));
    await user.click(screen.getByRole("button", { name: "Sombra" }));
    await user.click(screen.getByRole("button", { name: "Color principal" }));
    await user.click(screen.getByRole("radio", { name: "Rojo" }));
    await user.click(screen.getByRole("button", { name: /^Animación:/ }));
    await user.click(screen.getByRole("radio", { name: "Salto" }));
    const fromBar = text();
    expect(fromBar).toMatchObject({
      stroke: { isEnabled: true },
      shadow: { isEnabled: true },
      animation: { isEnabled: true, id: "jump" },
    });
    expect(mainTextColor(fromBar)).toEqual(RED);

    await user.click(screen.getByRole("button", { name: "Fuente y estilo" }));
    const panel = await screen.findByRole("dialog", {
      name: "Fuente y estilo",
    });
    const resetButton = within(panel).getByRole("button", {
      name: "Restablecer",
    });
    expect(resetButton).toBeDisabled();

    // Los mismos ajustes, ahora desde el panel.
    await user.click(within(panel).getByRole("radio", { name: "Lenta" }));
    for (const name of ["Contorno", "Color propio", "Animación"]) {
      await user.click(within(panel).getByRole("checkbox", { name }));
    }
    act(() => {
      const { id, background } = text();
      editorStore
        .getState()
        .editElement(
          id,
          boxColorPatch(text(), { ...background, color: WHITE })
        );
    });
    await user.click(resetButton);
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Restablecer",
      })
    );
    expect(text()).toEqual({
      ...fromBar,
      x: expect.any(Number) as number,
      y: expect.any(Number) as number,
    });
    expect(resetButton).toBeDisabled();
  });

  it("«Fuente» abre y cierra la fila de fuentes, y pulsar una la elige", async () => {
    const user = userEvent.setup();
    renderWithRows();
    const fontButton = screen.getByRole("button", { name: /^Fuente:/ });
    expect(fontButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("radiogroup", { name: "Fuente" })).toBeNull();

    await user.click(fontButton);
    expect(fontButton).toHaveAttribute("aria-expanded", "true");
    const row = screen.getByRole("radiogroup", { name: "Fuente" });
    await user.click(within(row).getByRole("radio", { name: "Pacifico" }));
    expect(text().fontId).toBe("pacifico");
    expect(within(row).getByRole("radio", { name: "Pacifico" })).toBeChecked();
    expect(fontButton).toHaveAccessibleName("Fuente: Pacifico");

    await user.click(fontButton);
    expect(screen.queryByRole("radiogroup", { name: "Fuente" })).toBeNull();
  });

  it("sin WebGL (jsdom), «Filtros» avisa y no abre su fila", async () => {
    const user = userEvent.setup();
    renderWithRows();
    const button = screen.getByRole("button", { name: "Filtros: Sin filtro" });
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("radiogroup", { name: "Filtros" })).toBeNull();
    expect(toastStore.getState().toasts).toContainEqual(
      expect.objectContaining({
        kind: "error",
        title: FILTERS_UNSUPPORTED_MESSAGE,
      })
    );
    act(() => toastStore.setState({ toasts: [] }));
  });

  it("el botón de la fuente muestra su nombre y, en pantallas estrechas, «Aa»", () => {
    const { unmount } = renderInToolbar(<TextToolbar />);
    expect(screen.getByRole("button", { name: /^Fuente:/ })).toHaveTextContent(
      "Sistema"
    );
    unmount();

    mockMediaQueries((query) => query === NARROW_TOOLBAR_QUERY);
    renderInToolbar(<TextToolbar />);
    const font = screen.getByRole("button", { name: /^Fuente:/ });
    expect(font).toHaveTextContent("Aa");
    // El nombre accesible sigue diciendo qué fuente es.
    expect(font).toHaveAccessibleName("Fuente: Sistema");
  });

  it("«Diseño» pasa de solo texto a caja y a los colores al revés, sin mover el centro, y «Restablecer» no lo cuenta", async () => {
    const user = userEvent.setup();
    setDesign("textOnly", RED);
    renderInToolbar(<TextToolbar />);
    const design = screen.getByRole("button", { name: /^Diseño:/ });
    expect(design).toHaveAccessibleName("Diseño: solo texto");
    const centerX = () => text().x + fakeMeasureTextBox(text()).width / 2;
    const center = centerX();
    const pastBefore = editorStore.getState().past.length;

    await user.click(design);
    expect(design).toHaveAccessibleName(
      "Diseño: con caja, el color principal en la caja"
    );
    expect(text().background).toMatchObject({ isEnabled: true });
    expect(mainTextColor(text())).toEqual(RED);
    expect(paintedTextColor(text())).toEqual(partnerColor(RED));
    expect(centerX()).toBeCloseTo(center);

    await user.click(design);
    expect(design).toHaveAccessibleName(
      "Diseño: con caja, el color principal en las letras"
    );
    expect(paintedTextColor(text())).toEqual(RED);
    expect(startingTextStyle(text())).toMatchObject({
      isMainColorInText: true,
      background: { isEnabled: true },
    });

    await user.click(design);
    expect(design).toHaveAccessibleName("Diseño: solo texto");
    expect(text().background.isEnabled).toBe(false);
    expect(centerX()).toBeCloseTo(center);
    // Un paso del historial por clic.
    expect(editorStore.getState().past).toHaveLength(pastBefore + 3);
  });

  it("«Color principal» pinta las letras sin caja y la caja si la tiene, con el otro color a juego y en un solo paso", async () => {
    const user = userEvent.setup();
    setDesign("textOnly", WHITE);
    renderWithRows();
    await user.click(screen.getByRole("button", { name: "Color principal" }));
    const pickRed = () =>
      user.click(screen.getByRole("radio", { name: "Rojo" }));

    const pastBefore = editorStore.getState().past.length;
    await pickRed();
    expect(paintedTextColor(text())).toEqual(RED);
    expect(text().background.isEnabled).toBe(false);
    expect(editorStore.getState().past).toHaveLength(pastBefore + 1);

    act(() => setDesign("coloredBox", WHITE));
    await pickRed();
    expect(paintedBoxColor(text().background)).toMatchObject({
      ...RED,
      a: text().background.color.a,
    });
    expect(paintedTextColor(text())).toEqual(partnerColor(RED));
  });

  it("la fila de «Color principal» marca el del texto; uno que no está se elige y se ve en «Más colores»", async () => {
    const user = userEvent.setup();
    setDesign("textOnly", RED);
    renderWithRows();
    const button = screen.getByRole("button", { name: "Color principal" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const row = screen.getByRole("radiogroup", { name: "Color principal" });
    const red = within(row).getByRole("radio", { name: "Rojo" });
    expect(red).toBeChecked();
    // Volver a pulsarlo no lo quita.
    await user.click(red);
    expect(red).toBeChecked();
    expect(mainTextColor(text())).toEqual(RED);

    await user.click(screen.getByRole("button", { name: "Más colores" }));
    const picker = await screen.findByRole("dialog", {
      name: "Color principal",
    });
    // La transparencia está en «Fuente y estilo».
    expect(within(picker).queryByRole("slider", { name: "Alpha" })).toBeNull();
    const hex = within(picker).getByLabelText("Hex");
    await user.clear(hex);
    await user.type(hex, "336699");
    await user.keyboard("{Escape}");
    expect(mainTextColor(text())).toEqual({ r: 51, g: 102, b: 153, a: 1 });
    expect(within(row).queryByRole("radio", { checked: true })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Más colores: #336699" })
    ).toBeVisible();

    await user.click(button);
    expect(
      screen.queryByRole("radiogroup", { name: "Color principal" })
    ).toBeNull();
  });

  it("un solo botón abre «Fuente y estilo»; ya no hay un botón aparte de estilo", async () => {
    const user = userEvent.setup();
    renderInToolbar(<TextToolbar />);
    expect(
      screen.queryByRole("button", { name: "Estilo del texto" })
    ).toBeNull();

    await user.click(screen.getByRole("button", { name: "Fuente y estilo" }));
    const panel = await screen.findByRole("dialog", {
      name: "Fuente y estilo",
    });
    expect(within(panel).getByRole("region", { name: "Estilo" })).toBeVisible();
  });
});

describe("ElementActions", () => {
  const button = (name: string) => screen.queryByRole("button", { name });

  beforeEach(() => setDesign("coloredBox", BLACK));

  it("«Traer al frente» y «Enviar atrás» solo salen si hacen algo; con el teclado, el foco pasa al contrario", async () => {
    const user = userEvent.setup();
    render(<ElementActions />);
    // Un solo elemento: ya está delante y detrás.
    expect(button("Traer al frente")).toBeNull();
    expect(button("Enviar atrás")).toBeNull();

    // Uno nuevo, encima y seleccionado: solo se puede enviar atrás.
    act(() => {
      editorStore.getState().addText({ x: 10, y: 10 }, 100);
    });
    expect(button("Traer al frente")).toBeNull();
    button("Enviar atrás")?.focus();
    await user.keyboard("{Enter}");

    expect(selectIsSelectedAtBack(editorStore.getState())).toBe(true);
    expect(button("Enviar atrás")).toBeNull();
    expect(button("Traer al frente")).toHaveFocus();

    await user.click(button("Traer al frente") as HTMLElement);
    expect(selectIsSelectedAtFront(editorStore.getState())).toBe(true);
    expect(button("Traer al frente")).toBeNull();
  });

  it("«Fondo líquido» solo sale con un texto; sin caja de fondo se ve desactivado y al pulsarlo avisa sin cambiar nada", async () => {
    const user = userEvent.setup();
    act(() => toastStore.setState({ toasts: [] }));
    const { id, background } = text();
    act(() => {
      editorStore.getState().editElement(id, {
        background: { ...background, isEnabled: false },
      });
    });
    render(<ElementActions />);
    const gooey = () => button("Fondo líquido") as HTMLElement;
    expect(gooey()).toHaveAttribute("aria-pressed", "false");
    expect(gooey()).toHaveAttribute("aria-disabled", "true");
    const pastBefore = editorStore.getState().past.length;

    await user.click(gooey());
    expect(text().background).toMatchObject({
      isEnabled: false,
      isGooey: false,
    });
    expect(editorStore.getState().past).toHaveLength(pastBefore);
    expect(toastStore.getState().toasts).toContainEqual(
      expect.objectContaining({ kind: "error", title: GOOEY_NEEDS_BOX_MESSAGE })
    );

    // Con la caja, se activa en un solo paso.
    act(() => {
      editorStore.getState().editElement(id, {
        background: { ...text().background, isEnabled: true },
      });
    });
    expect(gooey()).not.toHaveAttribute("aria-disabled");
    await user.click(gooey());
    expect(gooey()).toHaveAttribute("aria-pressed", "true");
    expect(toastStore.getState().toasts).toContainEqual(
      expect.objectContaining({ kind: "success", title: GOOEY_ENABLED_MESSAGE })
    );
    act(() => editorStore.getState().undo());
    expect(text().background).toMatchObject({
      isEnabled: true,
      isGooey: false,
    });

    act(() => {
      editorStore.getState().addImages([
        {
          src: "blob:imagen",
          width: 100,
          height: 50,
          center: { x: 50, y: 50 },
          animation: "none",
        },
      ]);
    });
    expect(button("Fondo líquido")).toBeNull();
  });

  it("el aviso de «Fondo líquido» solo sale si ningún otro texto lo tiene", async () => {
    const user = userEvent.setup();
    act(() => toastStore.setState({ toasts: [] }));
    const first = text();
    act(() => {
      addTextWithBox();
      editorStore.getState().stopTextEditing();
    });
    render(<ElementActions />);
    await user.click(button("Fondo líquido") as HTMLElement);
    expect(toastStore.getState().toasts).toHaveLength(1);
    act(() => toastStore.setState({ toasts: [] }));

    // En el primero, ya hay otro texto con el efecto: sin aviso.
    act(() => editorStore.getState().selectElement(first.id));
    await user.click(button("Fondo líquido") as HTMLElement);
    expect(text().background.isGooey).toBe(true);
    expect(toastStore.getState().toasts).toHaveLength(0);
  });

  it(`en un móvil, con ${MAX_GOOEY_TEXTS.touch} textos con «Fondo líquido», en otro se ve desactivado y avisa; al quitárselo a uno, se puede`, async () => {
    mockMediaQueries((query) => query === TOUCH_QUERY);
    onTestFinished(() => mockMediaQueries(() => false));
    const user = userEvent.setup();
    const first = text();
    act(() => {
      editorStore.getState().editElement(first.id, {
        background: { ...first.background, isGooey: true },
      });
      // El último, con el máximo, sale sin él.
      for (let index = 0; index < MAX_GOOEY_TEXTS.touch; index++) {
        addTextWithBox({ isGooey: true });
      }
      editorStore.getState().stopTextEditing();
      toastStore.setState({ toasts: [] });
    });
    const extra = text();
    render(<ElementActions />);
    const gooey = () => button("Fondo líquido") as HTMLElement;
    expect(gooey()).toHaveAttribute("aria-disabled", "true");

    await user.click(gooey());
    expect(text().background.isGooey).toBe(false);
    expect(toastStore.getState().toasts).toContainEqual(
      expect.objectContaining({
        kind: "error",
        title: gooeyLimitMessage(MAX_GOOEY_TEXTS.touch),
      })
    );

    // En uno que lo tiene, se puede quitar; entonces el otro ya puede.
    act(() => editorStore.getState().selectElement(first.id));
    expect(gooey()).not.toHaveAttribute("aria-disabled");
    await user.click(gooey());
    expect(text().background.isGooey).toBe(false);
    act(() => editorStore.getState().selectElement(extra.id));
    expect(gooey()).not.toHaveAttribute("aria-disabled");
    await user.click(gooey());
    expect(text().background.isGooey).toBe(true);
  });

  it("«Fondo desenfocado» y «Fondo líquido» no se combinan: con uno, el otro se ve desactivado y avisa", async () => {
    const user = userEvent.setup();
    act(() => toastStore.setState({ toasts: [] }));
    render(<ElementActions />);
    const blur = () => button("Fondo desenfocado") as HTMLElement;
    const gooey = () => button("Fondo líquido") as HTMLElement;

    await user.click(blur());
    expect(blur()).toHaveAttribute("aria-pressed", "true");
    // Se nota sin hacer nada más: no hace falta avisar.
    expect(toastStore.getState().toasts).toHaveLength(0);
    expect(gooey()).toHaveAttribute("aria-disabled", "true");
    await user.click(gooey());
    expect(text().background).toMatchObject({
      isBlurred: true,
      isGooey: false,
    });
    expect(toastStore.getState().toasts).toContainEqual(
      expect.objectContaining({
        kind: "error",
        title: GOOEY_NOT_WITH_BLUR_MESSAGE,
      })
    );

    await user.click(blur());
    await user.click(gooey());
    expect(blur()).toHaveAttribute("aria-disabled", "true");
    await user.click(blur());
    expect(text().background).toMatchObject({
      isBlurred: false,
      isGooey: true,
    });
    expect(toastStore.getState().toasts).toContainEqual(
      expect.objectContaining({
        kind: "error",
        title: BLUR_NOT_WITH_GOOEY_MESSAGE,
      })
    );
  });

  it("al activar «Fondo desenfocado», una caja opaca pasa al 50 %; al quitarlo, vuelve a la que tenía", async () => {
    const user = userEvent.setup();
    const { id, background } = text();
    const opaque = { r: 0, g: 0, b: 0, a: 1 };
    act(() => {
      editorStore.getState().editElement(id, {
        background: { ...background, color: opaque },
      });
    });
    const paintedAlpha = () => paintedBoxColor(text().background).a;
    render(<ElementActions />);
    const blur = button("Fondo desenfocado") as HTMLElement;
    await user.click(blur);
    expect(paintedAlpha()).toBe(0.5);

    // Aunque se suba, la próxima vez empieza otra vez en el 50 %.
    act(() => {
      editorStore.getState().editElement(id, {
        background: withPaintedBoxColor(text().background, {
          ...opaque,
          a: 0.8,
        }),
      });
    });
    expect(paintedAlpha()).toBe(0.8);
    await user.click(blur);
    expect(paintedAlpha()).toBe(1);
    await user.click(blur);
    expect(paintedAlpha()).toBe(0.5);

    // Un solo paso del historial devuelve las dos cosas.
    act(() => editorStore.getState().undo());
    expect(text().background.isBlurred).toBe(false);
    expect(paintedAlpha()).toBe(1);
  });

  it("con «Fondo desenfocado», «Color principal» conserva la opacidad de la caja", async () => {
    const user = userEvent.setup();
    const { id, background } = text();
    act(() => {
      editorStore.getState().editElement(id, {
        background: { ...background, isBlurred: true, blurredOpacity: 0.7 },
      });
    });
    renderWithRows();
    await user.click(screen.getByRole("button", { name: "Color principal" }));
    await user.click(screen.getByRole("radio", { name: "Blanco" }));
    expect(paintedBoxColor(text().background)).toEqual({ ...WHITE, a: 0.7 });
    // La de sin desenfoque sigue siendo la suya.
    expect(text().background.color.a).toBe(background.color.a);
  });

  it("sin WebGL 2, «Fondo líquido» se ve desactivado y al pulsarlo avisa sin cambiar nada", async () => {
    vi.mocked(canPaintGooey).mockReturnValueOnce(false);
    const user = userEvent.setup();
    const before = text().background;
    render(<ElementActions />);
    const gooey = button("Fondo líquido") as HTMLElement;
    expect(gooey).toHaveAttribute("aria-disabled", "true");

    await user.click(gooey);
    expect(text().background).toEqual(before);
    expect(toastStore.getState().toasts).toContainEqual(
      expect.objectContaining({
        kind: "error",
        title: GOOEY_UNSUPPORTED_MESSAGE,
      })
    );
  });
});
