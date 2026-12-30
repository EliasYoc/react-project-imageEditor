import { describe, expect, it } from "vitest";
import { createDefaultTextStyle } from "../model/factories";
import type {
  Gradient,
  Rgba,
  TextBackground,
  TextDesign,
  TextStyle,
} from "../model/types";
import { paintedTextColor } from "./boxTextColor";
import { partnerColor } from "./partnerColor";
import {
  boxColorPatch,
  boxTogglePatch,
  isTextMatchedToBox,
  mainColorPatch,
  mainTextColor,
  textDesignOf,
  textDesignPatch,
  textFillPatch,
  withTextDesign,
} from "./textDesign";

const rgba = (r: number, g: number, b: number, a = 1): Rgba => ({ r, g, b, a });
const WHITE = rgba(255, 255, 255);
const BLACK = rgba(0, 0, 0);
const RED = rgba(255, 59, 96);
const BLUE = rgba(0, 122, 255);
const GREEN = rgba(52, 199, 89);
const PASTEL_RED = partnerColor(RED);
const PASTEL_BLUE = partnerColor(BLUE);

const GRADIENT: Gradient = {
  type: "linear",
  angle: 90,
  center: { x: 0.5, y: 0.5 },
  stops: [
    { id: "a", color: GREEN, offset: 0 },
    { id: "b", color: BLUE, offset: 1 },
  ],
};

type Style = ReturnType<typeof createDefaultTextStyle>;

/** Un texto con ese diseño y todo lo demás automático, y su caja opaca. */
const styled = (design: TextDesign, main = RED): Style => {
  const start = createDefaultTextStyle();
  const background = { ...start.background, color: BLACK };
  return withTextDesign({ ...start, background }, design, main);
};

const apply = (style: Style, ...patches: Partial<TextStyle>[]): Style =>
  Object.assign({}, style, ...patches) as Style;

const paintBoxByHand = (style: Style, color: Rgba) =>
  apply(style, boxColorPatch(style, { ...style.background, color }));
const paintTextByHand = (style: Style, customColor: Rgba | null) =>
  apply(style, textFillPatch(style, { customColor, gradient: null }));
const changeDesign = (style: Style, design: TextDesign) =>
  apply(style, textDesignPatch(style, design));
const toggleBox = (style: Style, isEnabled: boolean) =>
  apply(style, boxTogglePatch(style, isEnabled));
const chooseMain = (style: Style, main: Rgba) =>
  apply(style, mainColorPatch(style, main));

/** Lo que se ve: el diseño, las letras y la caja (null si no hay). */
const look = (style: Style) => ({
  design: textDesignOf(style),
  text: paintedTextColor(style),
  box: style.background.isEnabled ? style.background.color : null,
});

const DESIGNS: TextDesign[] = ["textOnly", "coloredBox", "coloredText"];

describe("el diseño de un texto", () => {
  it("el color principal es el mismo en los tres: en las letras, en la caja y otra vez en las letras", () => {
    const textOnly = styled("textOnly");
    expect(look(textOnly)).toEqual({
      design: "textOnly",
      text: RED,
      box: null,
    });

    const coloredBox = changeDesign(textOnly, "coloredBox");
    expect(look(coloredBox)).toEqual({
      design: "coloredBox",
      text: PASTEL_RED,
      box: RED,
    });

    const coloredText = changeDesign(coloredBox, "coloredText");
    expect(look(coloredText)).toEqual({
      design: "coloredText",
      text: RED,
      box: PASTEL_RED,
    });

    // La vuelta entera lo deja como al empezar.
    expect(changeDesign(coloredText, "textOnly")).toEqual(textOnly);
    for (const style of [textOnly, coloredBox, coloredText]) {
      expect(mainTextColor(style)).toEqual(RED);
    }
  });

  it("un color elegido a mano no se pierde: los dos se intercambian", () => {
    // Letras verdes sobre la caja roja.
    const start = paintTextByHand(styled("coloredBox"), GREEN);
    const swapped = changeDesign(start, "coloredText");
    expect(look(swapped)).toMatchObject({ text: RED, box: GREEN });

    const textOnly = changeDesign(swapped, "textOnly");
    expect(look(textOnly)).toMatchObject({ text: RED, box: null });
    expect(look(changeDesign(textOnly, "coloredBox"))).toEqual(look(start));
  });

  it("la caja conserva su opacidad, y las letras son siempre opacas", () => {
    const start = paintBoxByHand(styled("coloredBox"), { ...RED, a: 0.6 });
    const swapped = changeDesign(start, "coloredText");
    expect(look(swapped)).toMatchObject({
      text: RED,
      box: { ...PASTEL_RED, a: 0.6 },
    });
  });

  it("un degradado sigue en las letras: solo cambia la caja", () => {
    let style = styled("textOnly");
    style = apply(
      style,
      textFillPatch(style, { customColor: null, gradient: GRADIENT })
    );
    for (const [design, box] of [
      ["coloredBox", RED],
      ["coloredText", PASTEL_RED],
    ] as const) {
      style = changeDesign(style, design);
      expect(style.gradient).toBe(GRADIENT);
      expect(style.customColor).toBeNull();
      expect(style.background.color).toEqual(box);
    }
  });

  it("al quitar la caja y volver a ponerla en el panel, queda como estaba", () => {
    for (const design of ["coloredBox", "coloredText"] as const) {
      const start = styled(design);
      const without = toggleBox(start, false);
      expect(look(without)).toEqual({
        design: "textOnly",
        text: RED,
        box: null,
      });
      expect(toggleBox(without, true)).toEqual(start);
    }
  });
});

describe("la casilla «Caja de fondo» con «Color propio»", () => {
  it("no cambia las letras, y la caja vuelve con el color que tenía", () => {
    const start = paintTextByHand(styled("coloredBox"), BLUE);
    const without = toggleBox(start, false);
    expect(look(without)).toMatchObject({ text: BLUE, box: null });
    expect(toggleBox(without, true)).toEqual(start);
  });

  it("si se eligió sin caja, al ponerla va a juego con él", () => {
    const start = paintTextByHand(styled("textOnly"), BLUE);
    expect(look(toggleBox(start, true))).toEqual({
      design: "coloredText",
      text: BLUE,
      box: PASTEL_BLUE,
    });
  });
});

describe("el color principal", () => {
  it.each(DESIGNS)("se cambia en «%s», y el otro lo sigue", (design) => {
    expect(chooseMain(styled(design), BLUE)).toEqual(styled(design, BLUE));
  });

  it("respeta el otro color si se eligió a mano y se ve", () => {
    const greenText = paintTextByHand(styled("coloredBox"), GREEN);
    expect(look(chooseMain(greenText, BLUE))).toMatchObject({
      text: GREEN,
      box: BLUE,
    });
    const greenBox = paintBoxByHand(styled("coloredText"), GREEN);
    expect(look(chooseMain(greenBox, BLUE))).toMatchObject({
      text: BLUE,
      box: GREEN,
    });
    // Sin caja no se ve: al ponerla, lleva el que acompaña al nuevo.
    const hidden = chooseMain(changeDesign(greenBox, "textOnly"), BLUE);
    expect(look(changeDesign(hidden, "coloredText"))).toMatchObject({
      text: BLUE,
      box: PASTEL_BLUE,
    });
  });

  it("sin caja, quita el degradado, para que el color se vea; con ella, lo respeta", () => {
    const withGradient = (design: TextDesign) =>
      apply(styled(design), { gradient: GRADIENT });
    expect(chooseMain(withGradient("textOnly"), BLUE).gradient).toBeNull();
    for (const design of ["coloredBox", "coloredText"] as const) {
      expect(chooseMain(withGradient(design), BLUE).gradient).toBe(GRADIENT);
    }
  });
});

describe("los colores de «Fuente y estilo»", () => {
  it("el de la caja: si es el principal, las letras lo siguen; si no, solo cambia la caja", () => {
    expect(look(paintBoxByHand(styled("coloredBox"), BLUE))).toMatchObject({
      text: PASTEL_BLUE,
      box: BLUE,
    });
    expect(look(paintBoxByHand(styled("coloredText"), BLUE))).toMatchObject({
      text: RED,
      box: BLUE,
    });
  });

  it("`isTextMatchedToBox` dice si las letras cambian de verdad con la caja", () => {
    const inBox = styled("coloredBox");
    expect(isTextMatchedToBox(inBox)).toBe(true);
    expect(look(paintBoxByHand(inBox, BLUE)).text).not.toEqual(
      look(inBox).text
    );

    for (const style of [
      styled("coloredText"),
      paintTextByHand(inBox, GREEN),
    ]) {
      expect(isTextMatchedToBox(style)).toBe(false);
      expect(look(paintBoxByHand(style, BLUE)).text).toEqual(look(style).text);
    }
    // Con un degradado, el color de debajo cambia, pero no se ve.
    expect(isTextMatchedToBox({ ...inBox, gradient: GRADIENT })).toBe(false);
  });

  it("«Color propio» en las letras: es el principal si va en ellas, y la caja lo sigue; al quitarlo vuelve el de antes", () => {
    for (const design of ["textOnly", "coloredText"] as const) {
      const custom = paintTextByHand(styled(design), BLUE);
      expect(mainTextColor(custom)).toEqual(BLUE);
      expect(custom.background.color).toEqual(PASTEL_BLUE);
      expect(paintTextByHand(custom, null)).toEqual(styled(design));
    }
    const custom = paintTextByHand(styled("coloredBox"), BLUE);
    expect(look(custom)).toMatchObject({ text: BLUE, box: RED });
    expect(paintTextByHand(custom, null)).toEqual(styled("coloredBox"));
  });

  it("al pasar de «Color propio» a «Degradado», el principal sigue siendo el de antes", () => {
    const custom = paintTextByHand(styled("textOnly"), BLUE);
    const patch = textFillPatch(custom, {
      customColor: null,
      gradient: GRADIENT,
    });
    expect(mainTextColor(apply(custom, patch))).toEqual(BLUE);
  });

  it("lo demás de la caja no cambia al pasar de un diseño a otro", () => {
    const extra: Partial<TextBackground> = {
      padding: 0.7,
      radius: 0.9,
      isBlurred: true,
      blurredOpacity: 0.8,
    };
    const start = styled("coloredBox", WHITE);
    const style = apply(start, {
      background: { ...start.background, ...extra },
    });
    for (const design of DESIGNS) {
      expect(changeDesign(style, design).background).toMatchObject(extra);
    }
  });
});
