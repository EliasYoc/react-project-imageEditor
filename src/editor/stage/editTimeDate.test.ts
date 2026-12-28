import { describe, expect, it } from "vitest";
import { cornerKeepingCenter, stickerCenter } from "./editTimeDate";

describe("cornerKeepingCenter", () => {
  const before = { width: 200, height: 100 };
  const after = { width: 300, height: 120 };

  it("sin girar, la esquina se mueve la mitad de lo que crece", () => {
    const sticker = { x: 50, y: 40, scale: 2, rotation: 0 };
    expect(cornerKeepingCenter(sticker, before, after)).toEqual({
      x: 50 - 100,
      y: 40 - 20,
    });
  });

  it("girado, el centro queda en el mismo sitio", () => {
    const sticker = { x: 50, y: 40, scale: 0.5, rotation: 90 };
    const corner = cornerKeepingCenter(sticker, before, after);
    const centerBefore = stickerCenter(sticker, before);
    const centerAfter = stickerCenter({ ...sticker, ...corner }, after);
    expect(centerAfter.x).toBeCloseTo(centerBefore.x);
    expect(centerAfter.y).toBeCloseTo(centerBefore.y);
  });
});
