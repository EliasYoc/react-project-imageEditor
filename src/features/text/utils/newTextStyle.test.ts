import { beforeEach, describe, expect, it, vi } from "vitest";
import { partnerColor } from "../../../editor/elements/partnerColor";
import {
  mainTextColor,
  textDesignOf,
  withTextDesign,
} from "../../../editor/elements/textDesign";
import { createDefaultTextStyle } from "../../../editor/model/factories";
import { MAX_GOOEY_TEXTS, type Rgba } from "../../../editor/model/types";
import { readableColorAt } from "../../../editor/stage/readableColorAt";
import {
  createInitialState,
  editorStore,
} from "../../../editor/store/editorStore";
import { newTextStyle } from "./newTextStyle";

vi.mock("../../../editor/stage/readableColorAt", () => ({
  readableColorAt: vi.fn(),
}));

const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };
const RED: Rgba = { r: 255, g: 59, b: 96, a: 1 };

const state = () => editorStore.getState();
const newStyle = () => ({
  ...createDefaultTextStyle(),
  ...newTextStyle({ x: 0, y: 0 }, 50),
});

const addGooeyText = () => {
  const style = withTextDesign(createDefaultTextStyle(), "coloredText", RED);
  return state().addText({ x: 0, y: 0 }, 50, {
    ...style,
    background: { ...style.background, isGooey: true },
  });
};

beforeEach(() => {
  vi.mocked(readableColorAt).mockReturnValue(BLACK);
  editorStore.setState(createInitialState());
});

describe("newTextStyle", () => {
  it("un texto nuevo sale sin caja y del color que se lee sobre lo de detrás", () => {
    const style = newStyle();
    expect(textDesignOf(style)).toBe("textOnly");
    expect(mainTextColor(style)).toEqual(BLACK);
    // La caja que no se ve ya va a juego.
    expect(style.background.color).toEqual(partnerColor(BLACK));
  });

  it("hereda «Fondo líquido», con su caja y sus colores, si el elemento de más arriba es un texto con él", () => {
    addGooeyText();
    const style = newStyle();
    expect(textDesignOf(style)).toBe("coloredText");
    expect(mainTextColor(style)).toEqual(RED);
    expect(style.background).toMatchObject({
      isGooey: true,
      color: partnerColor(RED),
    });

    // Una imagen encima los separaría: el nuevo no lo hereda.
    state().addImages([
      {
        src: "blob:imagen",
        width: 10,
        height: 10,
        center: { x: 0, y: 0 },
        animation: "none",
      },
    ]);
    expect(textDesignOf(newStyle())).toBe("textOnly");
  });

  it("con el máximo de textos con «Fondo líquido», sale como los demás", () => {
    for (let index = 0; index < MAX_GOOEY_TEXTS.desktop; index++) {
      addGooeyText();
    }
    expect(textDesignOf(newStyle())).toBe("textOnly");
  });
});
