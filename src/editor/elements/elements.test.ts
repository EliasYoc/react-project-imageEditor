import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawTextLineBackground } from "../../lib/textLineBackground/drawTextLineBackground";
import { ensureFont, isFontReady, resetFontLoader } from "./fontLoader";
import { FONTS, SYSTEM_FONT_FAMILY, getFont } from "./fonts";
import { createDefaultTextStyle } from "../model/factories";
import {
  imageNodeConfig,
  textNodeConfig,
  textPadding,
  type TextNodeInput,
} from "./nodeConfig";
import { snapToDocument } from "./snapping";
import { newTextPosition, textEditingBox } from "./textEditorBox";

const text = (extra: Partial<TextNodeInput> = {}): TextNodeInput => ({
  ...createDefaultTextStyle(),
  id: "t1",
  x: 10,
  y: 20,
  rotation: 30,
  scale: 2,
  isFlipped: false,
  text: "Hola",
  fontId: "pacifico",
  fontSize: 100,
  fontWeight: 900,
  align: "left",
  color: { r: 255, g: 0, b: 0, a: 1 },
  width: null,
  ...extra,
});

describe("fuentes", () => {
  it("cada id es único y la normal es la del sistema", () => {
    const ids = FONTS.map((font) => font.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(getFont("normal").family).toBe(SYSTEM_FONT_FAMILY);
  });
});

describe("textNodeConfig", () => {
  it("lleva posición, giro y escala uniforme al grupo (Label)", () => {
    expect(textNodeConfig(text()).label).toEqual({
      id: "t1",
      x: 10,
      y: 20,
      rotation: 30,
      scaleX: 2,
      scaleY: 2,
    });
  });

  it("traduce el estilo a Konva: familia, peso, color y ancho automático", () => {
    // Sin caja de fondo: el margen es el del texto suelto y el Tag no se pinta.
    const noBox = {
      background: { ...createDefaultTextStyle().background, isEnabled: false },
    };
    expect(textNodeConfig(text(noBox)).text).toMatchObject({
      text: "Hola",
      fontFamily: "Pacifico, cursive",
      fontSize: 100,
      fontStyle: "900",
      fill: "rgba(255, 0, 0, 1)",
      width: undefined,
      align: "left",
      lineHeight: 1.15,
      padding: 15,
      strokeEnabled: false,
      shadowEnabled: false,
    });
    expect(textNodeConfig(text(noBox)).tag.fill).toBeUndefined();
    expect(textNodeConfig(text({ width: 400 })).text.width).toBe(400);
  });

  it("con «Color propio», pinta ese color y no el automático", () => {
    const customColor = { r: 0, g: 122, b: 255, a: 0.8 };
    expect(textNodeConfig(text({ customColor })).text.fill).toBe(
      "rgba(0, 122, 255, 0.8)"
    );
  });

  it("contorno por fuera, proporcional al tamaño de letra", () => {
    const config = textNodeConfig(
      text({
        stroke: {
          isEnabled: true,
          customColor: { r: 0, g: 0, b: 0, a: 1 },
          width: 0.1,
        },
      })
    ).text;
    expect(config).toMatchObject({
      strokeEnabled: true,
      stroke: "rgba(0, 0, 0, 1)",
      // 10 px visibles: la mitad interior del trazo la tapa el relleno.
      strokeWidth: 20,
      fillAfterStrokeEnabled: true,
    });
  });

  it("sombra con desenfoque y desplazamiento proporcionales", () => {
    const config = textNodeConfig(
      text({
        shadow: {
          isEnabled: true,
          color: { r: 0, g: 0, b: 0, a: 0.5 },
          blur: 0.2,
          offset: 0.05,
        },
      })
    ).text;
    expect(config).toMatchObject({
      shadowEnabled: true,
      shadowColor: "rgba(0, 0, 0, 0.5)",
      shadowBlur: 20,
      shadowOffsetX: 5,
      shadowOffsetY: 5,
    });
  });

  it("caja de fondo: color y radio en el Tag, margen en el texto", () => {
    const element = text({
      align: "center",
      background: {
        isEnabled: true,
        color: { r: 255, g: 255, b: 0, a: 0.8 },
        padding: 0.3,
        radius: 0.25,
        isGooey: false,
      },
    });
    const config = textNodeConfig(element);
    expect(config.tag).toMatchObject({
      fill: "rgba(255, 255, 0, 0.8)",
      cornerRadius: 25,
    });
    expect(config.text).toMatchObject({ padding: 30, align: "center" });
    expect(textPadding(element)).toBe(30);
    // La caja sigue las líneas; volteado, en espejo (otro dibujo).
    expect(config.tag.sceneFunc).toBe(drawTextLineBackground);
    expect(
      textNodeConfig({ ...element, isFlipped: true }).tag.sceneFunc
    ).not.toBe(drawTextLineBackground);
    // En un grupo con «Fondo líquido», la caja la pinta el grupo: el Tag no
    // la pinta, pero el margen y el radio (para el contorno) siguen igual.
    const shared = textNodeConfig(element, true);
    expect(shared.tag.fill).toBeUndefined();
    expect(shared.tag.cornerRadius).toBe(25);
    expect(shared.text.padding).toBe(30);
  });

  it("las imágenes llevan su tamaño en píxeles del documento", () => {
    expect(
      imageNodeConfig({
        id: "i1",
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1.5,
        isFlipped: false,
        width: 300,
        height: 200,
      })
    ).toMatchObject({ width: 300, height: 200, scaleX: 1.5, scaleY: 1.5 });
  });

  it("un elemento volteado se pinta en espejo dentro de su caja, sin cambiar el nodo", () => {
    const image = {
      id: "i1",
      x: 0,
      y: 0,
      rotation: 0,
      scale: 1.5,
      width: 300,
      height: 200,
    };
    const flipped = imageNodeConfig({ ...image, isFlipped: true });
    expect(imageNodeConfig({ ...image, isFlipped: false }).sceneFunc).toBe(
      undefined
    );
    expect(textNodeConfig(text()).text.sceneFunc).toBe(undefined);
    expect(flipped).toMatchObject({ x: 0, scaleX: 1.5, scaleY: 1.5 });
    expect(textNodeConfig(text({ isFlipped: true })).text.sceneFunc).toBe(
      flipped.sceneFunc
    );

    // Voltea alrededor del centro de la caja y luego pinta como siempre.
    const calls: string[] = [];
    const context = {
      translate: (x: number, y: number) => calls.push(`translate ${x} ${y}`),
      scale: (x: number, y: number) => calls.push(`scale ${x} ${y}`),
    };
    const shape = {
      width: () => 300,
      _sceneFunc: () => calls.push("dibujo propio"),
    };
    // Solo lo que usa el dibujo en espejo (no hace falta un canvas).
    type SceneFunc = NonNullable<typeof flipped.sceneFunc>;
    flipped.sceneFunc?.(
      context as unknown as Parameters<SceneFunc>[0],
      shape as unknown as Parameters<SceneFunc>[1]
    );
    expect(calls).toEqual(["translate 300 0", "scale -1 1", "dibujo propio"]);
  });
});

describe("snapToDocument", () => {
  const doc = { width: 1000, height: 800 };

  it("ajusta el centro del elemento al centro del documento", () => {
    // Centro del elemento en (495, 300): a 5 px del centro horizontal.
    const result = snapToDocument(
      { x: 445, y: 250, width: 100, height: 100 },
      doc,
      8
    );
    expect(result.dx).toBe(5);
    expect(result.vertical).toEqual([500]);
    expect(result.dy).toBe(0);
    expect(result.horizontal).toEqual([]);
  });

  it("ajusta los bordes a los del documento y elige el más cercano", () => {
    const result = snapToDocument(
      { x: 3, y: 795 - 50, width: 200, height: 52 },
      doc,
      8
    );
    expect(result).toMatchObject({
      dx: -3,
      dy: 3,
      vertical: [0],
      horizontal: [800],
    });
  });

  it("fuera del umbral no ajusta", () => {
    expect(
      snapToDocument({ x: 100, y: 100, width: 50, height: 50 }, doc, 8)
    ).toEqual({ dx: 0, dy: 0, vertical: [], horizontal: [] });
  });
});

describe("textEditingBox", () => {
  const area = { x: 0, y: 100, width: 400, height: 600 };
  /** Un texto de ese ancho y de una línea baja (cabe a lo alto). */
  const wide = (width: number) => ({ width, height: 10 });

  it("coloca el editor horizontal, centrado y un poco por encima del centro de la zona libre", () => {
    const { scale, ...position } = textEditingBox(wide(100), 0.5, area);
    expect(scale).toBe(0.5);
    expect(position).toEqual({
      left: 200,
      // A un 40 % del alto libre (600), contando desde donde empieza (100).
      top: 340,
      maxHeight: undefined,
      transform: "translateX(-50%) scale(0.5)",
      transformOrigin: "50% 0",
    });
  });

  it("centra en la parte libre cuando algo tapa los lados", () => {
    const { left } = textEditingBox(wide(100), 1, {
      x: 50,
      y: 0,
      width: 300,
      height: 500,
    });
    expect(left).toBe(200);
  });

  it("se encoge si es más ancho que la zona libre (con su margen)", () => {
    // 400 de ancho menos 16 de margen por lado = 368 para un texto de 1000.
    const { scale } = textEditingBox(wide(1000), 1, area);
    expect(scale).toBeCloseTo(0.368);
    expect(1000 * scale).toBeLessThanOrEqual(400 - 2 * 16);
  });

  it("no lo agranda: un texto que cabe se ve con su tamaño", () => {
    expect(textEditingBox(wide(100), 0.3, area).scale).toBe(0.3);
  });

  it("sin zona medida (ancho 0) o sin ancho de texto, no lo encoge", () => {
    expect(textEditingBox(wide(1000), 0.4, { ...area, width: 0 }).scale).toBe(
      0.4
    );
    expect(textEditingBox(wide(0), 0.4, area).scale).toBe(0.4);
  });

  describe("con el teclado abierto (se ve hasta y = 500)", () => {
    const keyboard = { top: -Infinity, bottom: 500 };

    it("un texto que cabe encima del teclado no se mueve", () => {
      // De 340 a 440: por encima de 500 - 8 de margen.
      const box = textEditingBox(
        { width: 100, height: 100 },
        1,
        area,
        keyboard
      );
      expect(box.top).toBe(340);
      expect(box.maxHeight).toBeUndefined();
    });

    it("un texto que llegaría debajo del teclado sube lo justo", () => {
      // 200 × 1 de alto: termina a 8 del teclado, en 492.
      const box = textEditingBox(
        { width: 100, height: 200 },
        1,
        area,
        keyboard
      );
      expect(box.top).toBe(292);
      expect(box.maxHeight).toBeUndefined();
    });

    it("un texto más alto que todo lo que se ve empieza arriba y se desplaza por dentro", () => {
      // Se ve de 100 (bajo la cabecera) a 492: 392 de sitio en pantalla, que
      // con la escala 0,5 son 784 píxeles del editor.
      const box = textEditingBox(
        { width: 100, height: 2000 },
        0.5,
        area,
        keyboard
      );
      expect(box.top).toBe(100);
      expect(box.maxHeight).toBe(784);
    });

    it("si el navegador desplazó la vista, no sube por encima de lo que se ve", () => {
      const scrolled = { top: 150, bottom: 500 };
      const box = textEditingBox(
        { width: 100, height: 2000 },
        1,
        area,
        scrolled
      );
      expect(box.top).toBe(150);
      expect(box.maxHeight).toBe(342);
    });
  });

  it("sin teclado, un texto que se saldría por abajo también sube", () => {
    // La zona libre acaba en 700: termina en 692.
    const box = textEditingBox({ width: 100, height: 500 }, 1, area);
    expect(box.top).toBe(192);
  });
});

describe("newTextPosition", () => {
  const view = { x: 50, y: 20, scale: 0.5 };

  it("lleva la esquina del texto a donde estaba el editor, para que no salte al terminar", () => {
    // El editor, de 120 de ancho, centrado en la pantalla en x = 200 y con su
    // borde de arriba en y = 100.
    const { x, y } = newTextPosition({ left: 200, top: 100 }, 120, 1, view);
    expect(x).toBe(240);
    expect(y).toBe(160);
    // Vuelto a la pantalla, el texto ocupa el mismo sitio que el editor.
    expect(x * view.scale + view.x).toBe(170);
    expect(170 + (120 * view.scale) / 2).toBe(200);
    expect(y * view.scale + view.y).toBe(100);
  });

  it("con la escala del elemento, el texto sigue centrado donde estaba el editor", () => {
    const { x } = newTextPosition({ left: 200, top: 100 }, 120, 2, view);
    // Ocupa 120 × 2 × 0,5 = 120 en pantalla: de 140 a 260.
    expect(x * view.scale + view.x).toBe(140);
  });
});

describe("ensureFont", () => {
  const load = vi.fn();

  beforeEach(() => {
    resetFontLoader();
    load.mockReset();
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { load },
    });
  });
  afterEach(() => resetFontLoader());

  it("la fuente del sistema siempre está lista (no descarga nada)", async () => {
    expect(isFontReady("normal", 500)).toBe(true);
    expect(await ensureFont("normal", 500)).toBe(true);
    expect(load).not.toHaveBeenCalled();
  });

  it("descarga una vez aunque se pida varias veces a la vez", async () => {
    load.mockResolvedValue([{}]);
    const [a, b] = await Promise.all([
      ensureFont("pacifico", 400),
      ensureFont("pacifico", 400),
    ]);
    expect(a && b).toBe(true);
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith("400 64px Pacifico, cursive");
    expect(isFontReady("pacifico", 400)).toBe(true);
  });

  it("si la fuente no está declarada, no la marca como lista", async () => {
    load.mockResolvedValue([]);
    expect(await ensureFont("kalam", 400)).toBe(false);
    expect(isFontReady("kalam", 400)).toBe(false);
  });
});
