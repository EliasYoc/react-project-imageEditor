import { describe, expect, it } from "vitest";
import { snapToDocument } from "./snapping";

const doc = { width: 200, height: 100 };

describe("snapToDocument", () => {
  it("pega el borde de la caja al borde del documento", () => {
    const snap = snapToDocument({ x: 3, y: 40, width: 20, height: 10 }, doc, 5);
    expect(snap.dx).toBe(-3);
    expect(snap.vertical).toEqual([0]);
  });

  it("sin los bordes, la caja junto al borde no se pega, y al centro sí", () => {
    const nearEdge = snapToDocument(
      { x: 3, y: 40, width: 20, height: 10 },
      doc,
      5,
      false
    );
    expect(nearEdge.dx).toBe(0);
    expect(nearEdge.vertical).toEqual([]);

    const nearCenter = snapToDocument(
      { x: 92, y: 10, width: 20, height: 10 },
      doc,
      5,
      false
    );
    expect(nearCenter.dx).toBe(-2);
    expect(nearCenter.vertical).toEqual([100]);
  });
});
