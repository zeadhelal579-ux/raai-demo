import { describe, expect, it } from "vitest";
import {
  MIN_BOX,
  boxFromPoints,
  boxesEqual,
  clampBox,
  moveBox,
  resizeBox,
  roundBox,
} from "@raai/ui/annotation";

const image = { width: 1000, height: 500 };
const box = { x: 100, y: 100, width: 200, height: 150 };

describe("moveBox", () => {
  it("moves by the offset and keeps the size", () => {
    expect(moveBox(box, 30, -20, image)).toEqual({ ...box, x: 130, y: 80 });
  });

  it("stops at every image edge without squashing the box", () => {
    expect(moveBox(box, -500, 0, image).x).toBe(0);
    expect(moveBox(box, 0, -500, image).y).toBe(0);
    expect(moveBox(box, 5000, 0, image).x).toBe(image.width - box.width);
    expect(moveBox(box, 0, 5000, image).y).toBe(image.height - box.height);
    expect(moveBox(box, 5000, 5000, image)).toMatchObject({
      width: box.width,
      height: box.height,
    });
  });
});

describe("resizeBox", () => {
  it("each corner moves only its own two edges", () => {
    expect(resizeBox(box, "se", 20, 10, image)).toEqual({ x: 100, y: 100, width: 220, height: 160 });
    expect(resizeBox(box, "nw", 20, 10, image)).toEqual({ x: 120, y: 110, width: 180, height: 140 });
    expect(resizeBox(box, "ne", 20, 10, image)).toEqual({ x: 100, y: 110, width: 220, height: 140 });
    expect(resizeBox(box, "sw", 20, 10, image)).toEqual({ x: 120, y: 100, width: 180, height: 160 });
  });

  it("each side moves one edge and leaves the other axis alone", () => {
    expect(resizeBox(box, "e", 40, 99, image)).toEqual({ ...box, width: 240 });
    expect(resizeBox(box, "w", 40, 99, image)).toEqual({ ...box, x: 140, width: 160 });
    expect(resizeBox(box, "s", 99, 40, image)).toEqual({ ...box, height: 190 });
    expect(resizeBox(box, "n", 99, 40, image)).toEqual({ ...box, y: 140, height: 110 });
  });

  it("shrinks to the minimum and never flips inside out", () => {
    const squeezed = resizeBox(box, "e", -5000, 0, image);
    expect(squeezed.width).toBe(MIN_BOX);
    expect(squeezed.x).toBe(box.x);
    const top = resizeBox(box, "n", 0, 5000, image);
    expect(top.height).toBe(MIN_BOX);
    expect(top.y + top.height).toBe(box.y + box.height);
  });

  it("stops at the image border", () => {
    expect(resizeBox(box, "se", 5000, 5000, image)).toMatchObject({
      width: image.width - box.x,
      height: image.height - box.y,
    });
    expect(resizeBox(box, "nw", -5000, -5000, image)).toMatchObject({ x: 0, y: 0 });
  });
});

describe("boxFromPoints", () => {
  it("builds the same box whichever corner the drag starts from", () => {
    const a = boxFromPoints({ x: 50, y: 60 }, { x: 150, y: 260 }, image);
    const b = boxFromPoints({ x: 150, y: 260 }, { x: 50, y: 60 }, image);
    expect(a).toEqual({ x: 50, y: 60, width: 100, height: 200 });
    expect(b).toEqual(a);
  });

  it("clamps points dragged outside the picture", () => {
    expect(boxFromPoints({ x: 900, y: 400 }, { x: 5000, y: 5000 }, image)).toEqual({
      x: 900,
      y: 400,
      width: 100,
      height: 100,
    });
  });
});

describe("clampBox", () => {
  it("pulls an out-of-bounds box back inside, at least the minimum size", () => {
    expect(clampBox({ x: -10, y: 480, width: 4, height: 100 }, image)).toEqual({
      x: 0,
      y: 400,
      width: MIN_BOX,
      height: 100,
    });
  });
});

describe("boxesEqual and roundBox", () => {
  it("compares in whole pixels", () => {
    expect(boxesEqual({ x: 1.2, y: 2, width: 3, height: 4 }, { x: 1, y: 2, width: 3.4, height: 4 })).toBe(true);
    expect(boxesEqual(box, { ...box, x: 102 })).toBe(false);
    expect(boxesEqual(null, null)).toBe(true);
    expect(boxesEqual(box, null)).toBe(false);
  });

  it("rounds every field", () => {
    expect(roundBox({ x: 1.5, y: 2.4, width: 3.6, height: 4.49 })).toEqual({
      x: 2,
      y: 2,
      width: 4,
      height: 4,
    });
  });
});
