import type { Container } from "konva/lib/Container";
import type { Node as KonvaNode } from "konva/lib/Node";
import { Transform } from "konva/lib/Util";
import { describe, expect, it } from "vitest";
import { createImageElement } from "../model/factories";
import { elementAtPoint } from "./elementAtPoint";

/** Un elemento (solo cuentan su id y su zIndex). */
const element = (id: string, zIndex: number) =>
  createImageElement({
    id,
    zIndex,
    src: "",
    width: 100,
    height: 50,
    center: { x: 0, y: 0 },
    animation: "none",
  });

interface FakeNode {
  id: string;
  x: number;
  y: number;
  rotation?: number;
  isVisible?: boolean;
}

/**
 * La capa de elementos simulada (jsdom no puede crear figuras de Konva): un
 * nodo de 100 × 50 por elemento, con la vista desplazada 10 px y a escala 2.
 * La transformación es la de Konva.
 */
const layerWith = (...nodes: FakeNode[]) => {
  const fakeNodes = nodes.map(
    ({ id, x, y, rotation = 0, isVisible = true }) => ({
      id: () => id,
      isVisible: () => isVisible,
      getAbsoluteTransform: () =>
        new Transform()
          .translate(10, 10)
          .scale(2, 2)
          .translate(x, y)
          .rotate((rotation * Math.PI) / 180),
      getClientRect: () => ({ x: 0, y: 0, width: 100, height: 50 }),
    })
  );
  return {
    findOne: (matches: (node: KonvaNode) => boolean) =>
      fakeNodes.find((node) => matches(node as unknown as KonvaNode)),
  } as unknown as Container;
};

describe("elementAtPoint", () => {
  it("encuentra el elemento bajo el punto, con la vista aplicada", () => {
    // El nodo va de (0, 0) a (100, 50): en pantalla, de (10, 10) a (210, 110).
    const layer = layerWith({ id: "a", x: 0, y: 0 });
    const elements = [element("a", 1)];
    expect(elementAtPoint(layer, elements, { x: 200, y: 100 })).toBe("a");
    expect(elementAtPoint(layer, elements, { x: 220, y: 100 })).toBeNull();
  });

  it("si se tapan, gana el de más arriba", () => {
    const layer = layerWith({ id: "a", x: 0, y: 0 }, { id: "b", x: 50, y: 0 });
    // (160, 50) en pantalla es (75, 20) en el documento: está en los dos.
    const point = { x: 160, y: 50 };
    expect(
      elementAtPoint(layer, [element("a", 2), element("b", 1)], point)
    ).toBe("a");
    expect(
      elementAtPoint(layer, [element("a", 1), element("b", 2)], point)
    ).toBe("b");
  });

  it("cuenta el giro: no basta con estar en el rectángulo que lo rodea", () => {
    // Girado 90°: ocupa de x = -50 a 0 y de y = 0 a 100 en el documento.
    const layer = layerWith({ id: "a", x: 0, y: 0, rotation: 90 });
    const elements = [element("a", 1)];
    // (-25, 50) en el documento → (-40, 110) en pantalla.
    expect(elementAtPoint(layer, elements, { x: -40, y: 110 })).toBe("a");
    // (50, 25) estaría dentro sin girar, pero ya no.
    expect(elementAtPoint(layer, elements, { x: 110, y: 60 })).toBeNull();
  });

  it("un elemento sin nodo (una imagen que aún se abre) u oculto no cuenta", () => {
    const layer = layerWith({ id: "a", x: 0, y: 0, isVisible: false });
    const elements = [element("a", 1), element("b", 2)];
    expect(elementAtPoint(layer, elements, { x: 100, y: 50 })).toBeNull();
  });
});
