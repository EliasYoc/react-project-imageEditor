import { layoutToast, wrapLines, type MeasureText } from "./toastLayout";
import {
  BODY_PADDING,
  LINE_HEIGHT,
  PILL_HEIGHT,
  PILL_PADDING_END,
  PILL_TEXT_START,
  TOAST_WIDTH,
} from "./toastSizes";

/** Cada letra mide 6 en el título y 5 en la descripción. */
const measure: MeasureText = (text, role) =>
  text.length * (role === "title" ? 6 : 5);

const layoutOf = (overrides: Partial<Parameters<typeof layoutToast>[0]>) =>
  layoutToast(
    {
      kind: "success",
      anchor: "top-center",
      title: "Cambios guardados",
      description: "",
      isLoading: false,
      loadingText: "Guardando…",
      ...overrides,
    },
    measure
  );

describe("layoutToast", () => {
  it("la cápsula mide su texto más los márgenes y el icono", () => {
    const layout = layoutOf({});
    expect(layout.titlePillWidth).toBe(
      PILL_TEXT_START + 17 * 6 + PILL_PADDING_END
    );
  });

  it("sin icono («none»), la cápsula se estrecha y el título empieza antes", () => {
    const layout = layoutOf({ kind: "none", isLoading: true });
    expect(layout.titleStart).toBe(PILL_PADDING_END);
    expect(layout.titlePillWidth).toBe(
      PILL_PADDING_END + 17 * 6 + PILL_PADDING_END
    );
    // Mientras carga sigue el círculo que gira, en el sitio del icono.
    expect(layout.loadingPillWidth).toBe(
      PILL_TEXT_START + "Guardando…".length * 6 + PILL_PADDING_END
    );
  });

  it("un título largo se corta con «…» y la cápsula no pasa de la caja", () => {
    const layout = layoutOf({ title: "a".repeat(60) });
    expect(layout.title.endsWith("…")).toBe(true);
    expect(layout.titlePillWidth).toBeLessThan(TOAST_WIDTH);
  });

  it("sin título, la cápsula solo lleva el icono", () => {
    expect(layoutOf({ title: "  " }).title).toBe("");
    expect(layoutOf({ title: "" }).titlePillWidth).toBeLessThan(50);
  });

  it("sin descripción, mide lo que la cápsula", () => {
    const layout = layoutOf({});
    expect(layout.lines).toEqual([]);
    expect(layout.height).toBe(PILL_HEIGHT);
  });

  it("con descripción, la caja crece con sus líneas", () => {
    const layout = layoutOf({ description: "Tus cambios se guardaron." });
    expect(layout.lines).toEqual(["Tus cambios se guardaron."]);
    expect(layout.bodyHeight).toBe(2 * BODY_PADDING + LINE_HEIGHT - 2);
    expect(layout.height).toBe(PILL_HEIGHT + layout.bodyHeight);
  });

  it("el texto de «cargando» solo cuenta si empieza cargando", () => {
    expect(layoutOf({}).loadingText).toBe("");
    expect(layoutOf({ isLoading: true }).loadingText).toBe("Guardando…");
  });
});

describe("wrapLines", () => {
  it("reparte por palabras sin pasar del ancho", () => {
    const lines = wrapLines("uno dos tres cuatro", 40, 3, "body", measure);
    expect(lines).toEqual(["uno dos", "tres", "cuatro"]);
    for (const line of lines) {
      expect(measure(line, "body")).toBeLessThanOrEqual(40);
    }
  });

  it("si sobran líneas, la última acaba en «…»", () => {
    const lines = wrapLines(
      "uno dos tres cuatro cinco",
      40,
      2,
      "body",
      measure
    );
    expect(lines).toHaveLength(2);
    expect(lines[1].endsWith("…")).toBe(true);
    expect(measure(lines[1], "body")).toBeLessThanOrEqual(40);
  });

  it("una palabra más larga que la línea también se corta", () => {
    const [line] = wrapLines("a".repeat(20), 40, 3, "body", measure);
    expect(line.endsWith("…")).toBe(true);
    expect(measure(line, "body")).toBeLessThanOrEqual(40);
  });
});
