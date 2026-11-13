import { describe, expect, it, vi } from "vitest";
import type { Detection } from "@raai/types";
import { drawFrame } from "./overlayRenderer";
import { OVERLAY } from "./overlayPalette";

function fakeContext() {
  const calls: Array<[string, ...unknown[]]> = [];
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push([name, ...args]);
    };
  const ctx = {
    canvas: { width: 1280, height: 720 },
    measureText: () => ({ width: 40 }),
    clearRect: record("clearRect"),
    beginPath: record("beginPath"),
    moveTo: record("moveTo"),
    lineTo: record("lineTo"),
    closePath: record("closePath"),
    fill: record("fill"),
    stroke: record("stroke"),
    arc: record("arc"),
    strokeRect: record("strokeRect"),
    fillRect: record("fillRect"),
    fillText: record("fillText"),
    set strokeStyle(v: string) {
      calls.push(["strokeStyle", v]);
    },
    set fillStyle(v: string) {
      calls.push(["fillStyle", v]);
    },
    set lineWidth(v: number) {
      calls.push(["lineWidth", v]);
    },
    set font(v: string) {
      calls.push(["font", v]);
    },
    set textBaseline(v: string) {
      calls.push(["textBaseline", v]);
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

const detection: Detection = {
  frame: 46,
  t: 1.535,
  trackId: "R001",
  tagId: "TAG-1001",
  bbox: [303, 98, 544, 374],
  maskPolygon: [
    [310, 120],
    [800, 130],
    [790, 450],
  ],
  keypoints: [
    { name: "wither", x: 400, y: 150, score: 0.96 },
    { name: "shoulder", x: 380, y: 200, score: 0.97 },
    { name: "pinbone", x: 800, y: 180, score: 1 },
  ],
  posture: "STANDING",
  weightKg: 176.8,
  distanceM: 2.57,
  poseConfidence: 0.985,
};

const allOn = {
  boxes: true,
  keypoints: true,
  skeleton: true,
  mask: true,
  labels: true,
};
const options = {
  scale: 0.5,
  dpr: 1,
  trackLabel: (d: Detection) => `${d.tagId} · Standing`,
  distanceLabel: (m: number) => `Distance: ${m} m`,
};

describe("drawFrame", () => {
  it("clears the canvas and draws the box at source coordinates times the scale", () => {
    const { ctx, calls } = fakeContext();
    drawFrame(ctx, [detection], allOn, options);
    expect(calls[0]).toEqual(["clearRect", 0, 0, 1280, 720]);
    expect(calls).toContainEqual(["strokeRect", 151.5, 49, 272, 187]);
    expect(calls).toContainEqual(["strokeStyle", OVERLAY.box]);
  });

  it("draws one filled keypoint per detected point and a skeleton link when both ends exist", () => {
    const { ctx, calls } = fakeContext();
    drawFrame(ctx, [detection], allOn, options);
    expect(calls.filter(([n]) => n === "arc")).toHaveLength(3);
    // wither–shoulder and wither–pinbone exist; the girth and height links do not.
    expect(calls.filter(([n]) => n === "lineTo").length).toBe(2 + 2); // two skeleton lines + two mask segments
  });

  it("draws the track label and the distance text", () => {
    const { ctx, calls } = fakeContext();
    drawFrame(ctx, [detection], allOn, options);
    const texts = calls.filter(([n]) => n === "fillText").map(([, t]) => t);
    expect(texts).toContain("TAG-1001 · Standing");
    expect(texts).toContain("Distance: 2.57 m");
    expect(texts).toContain("Wither 96");
  });

  it("skips every layer that is switched off", () => {
    const { ctx, calls } = fakeContext();
    const off = {
      boxes: false,
      keypoints: false,
      skeleton: false,
      mask: false,
      labels: false,
    };
    drawFrame(ctx, [detection], off, options);
    const drawn = calls.map(([n]) => n);
    for (const name of [
      "strokeRect",
      "arc",
      "fillText",
      "fill",
      "stroke",
      "lineTo",
    ]) {
      expect(drawn).not.toContain(name);
    }
  });

  it("draws nothing but a clear for an empty frame", () => {
    const { ctx, calls } = fakeContext();
    const spy = vi.fn();
    drawFrame(ctx, [], allOn, { ...options, trackLabel: spy });
    expect(spy).not.toHaveBeenCalled();
    expect(calls.filter(([n]) => n === "strokeRect")).toHaveLength(0);
  });
});
