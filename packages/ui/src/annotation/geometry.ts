/**
 * Pure box geometry for the annotation editor (spec §7.10). Every function
 * works in source-image pixels, top-left origin, and returns a box that is
 * inside the image — so the editor can never produce an out-of-bounds box
 * whatever the pointer or keyboard does. Kept free of React so it is trivial
 * to test.
 */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Corner and edge handles, named by compass point. */
export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/** Smallest box the editor will keep, in image pixels. */
export const MIN_BOX = 8;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

/** Pulls a point inside the image. */
export function clampPoint(point: Point, size: Size): Point {
  return {
    x: clamp(point.x, 0, size.width),
    y: clamp(point.y, 0, size.height),
  };
}

/** Keeps a box inside the image and at least `min` pixels in each direction. */
export function clampBox(box: Box, size: Size, min = MIN_BOX): Box {
  const width = clamp(box.width, min, size.width);
  const height = clamp(box.height, min, size.height);
  return {
    x: clamp(box.x, 0, size.width - width),
    y: clamp(box.y, 0, size.height - height),
    width,
    height,
  };
}

/** Moves a box by (dx, dy), stopping at the image edges without changing its size. */
export function moveBox(start: Box, dx: number, dy: number, size: Size): Box {
  return {
    ...start,
    x: clamp(start.x + dx, 0, size.width - start.width),
    y: clamp(start.y + dy, 0, size.height - start.height),
  };
}

/**
 * Drags one handle by (dx, dy). The opposite edges stay put; the dragged edge
 * stops at the image border and at `min` pixels from the opposite edge, so a
 * box can shrink to its minimum but never flip inside out.
 */
export function resizeBox(
  start: Box,
  handle: Handle,
  dx: number,
  dy: number,
  size: Size,
  min = MIN_BOX,
): Box {
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;
  if (handle.includes("w")) left = clamp(start.x + dx, 0, right - min);
  if (handle.includes("e")) right = clamp(right + dx, left + min, size.width);
  if (handle.includes("n")) top = clamp(start.y + dy, 0, bottom - min);
  if (handle.includes("s")) bottom = clamp(bottom + dy, top + min, size.height);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The box spanned by two points (either order), clamped to the image. */
export function boxFromPoints(a: Point, b: Point, size: Size): Box {
  const p = clampPoint(a, size);
  const q = clampPoint(b, size);
  return {
    x: Math.min(p.x, q.x),
    y: Math.min(p.y, q.y),
    width: Math.abs(q.x - p.x),
    height: Math.abs(q.y - p.y),
  };
}

export function roundBox(box: Box): Box {
  return {
    x: Math.round(box.x),
    y: Math.round(box.y),
    width: Math.round(box.width),
    height: Math.round(box.height),
  };
}

export function boxesEqual(a: Box | null, b: Box | null): boolean {
  if (!a || !b) return a === b;
  return (
    Math.round(a.x) === Math.round(b.x) &&
    Math.round(a.y) === Math.round(b.y) &&
    Math.round(a.width) === Math.round(b.width) &&
    Math.round(a.height) === Math.round(b.height)
  );
}
