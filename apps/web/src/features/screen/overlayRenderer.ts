import type { Detection, KeypointName } from "@raai/types";
import {
  KEYPOINT_COLORS,
  KEYPOINT_LABELS,
  OVERLAY,
  SKELETON_LINKS,
} from "./overlayPalette";

export interface OverlayLayers {
  boxes: boolean;
  keypoints: boolean;
  skeleton: boolean;
  mask: boolean;
  labels: boolean;
}

export interface DrawOptions {
  /** Canvas pixels per source-video pixel. */
  scale: number;
  /** Device pixel ratio, so line widths and fonts stay crisp. */
  dpr: number;
  /** Localised text, supplied by the caller so this module stays pure. */
  trackLabel: (d: Detection) => string;
  distanceLabel: (meters: number) => string;
}

/**
 * Draws one frame's detections onto a canvas (spec §7.8): mask, box, skeleton,
 * keypoints with confidences, track label and distance. A pure function of its
 * arguments (no React, no DOM beyond the context), so it is unit-tested and
 * called at video-frame rate without touching React state.
 */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  detections: readonly Detection[],
  layers: OverlayLayers,
  { scale, dpr, trackLabel, distanceLabel }: DrawOptions,
): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.textBaseline = "middle";
  const px = (v: number) => v * scale;

  for (const d of detections) {
    const [bx, by, bw, bh] = d.bbox;

    if (layers.mask && d.maskPolygon && d.maskPolygon.length > 2) {
      ctx.beginPath();
      d.maskPolygon.forEach(([x, y], i) =>
        i === 0 ? ctx.moveTo(px(x), px(y)) : ctx.lineTo(px(x), px(y)),
      );
      ctx.closePath();
      ctx.fillStyle = OVERLAY.maskFill;
      ctx.fill();
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = OVERLAY.maskStroke;
      ctx.stroke();
    }

    if (layers.boxes) {
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = OVERLAY.box;
      ctx.strokeRect(px(bx), px(by), px(bw), px(bh));
    }

    const byName = new Map<KeypointName, Detection["keypoints"][number]>(
      d.keypoints.map((k) => [k.name, k]),
    );

    if (layers.skeleton) {
      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = OVERLAY.skeleton;
      for (const [a, b] of SKELETON_LINKS) {
        const ka = byName.get(a);
        const kb = byName.get(b);
        if (!ka || !kb) continue;
        ctx.beginPath();
        ctx.moveTo(px(ka.x), px(ka.y));
        ctx.lineTo(px(kb.x), px(kb.y));
        ctx.stroke();
      }
    }

    if (layers.keypoints) {
      for (const k of d.keypoints) {
        ctx.beginPath();
        ctx.arc(px(k.x), px(k.y), 6 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = KEYPOINT_COLORS[k.name];
        ctx.fill();
        ctx.lineWidth = dpr;
        ctx.strokeStyle = OVERLAY.keypointOutline;
        ctx.stroke();
      }
    }

    if (layers.labels) {
      ctx.font = `${11 * dpr}px "JetBrains Mono Variable", monospace`;
      for (const k of d.keypoints) {
        const text = `${KEYPOINT_LABELS[k.name]} ${Math.round(k.score * 100)}`;
        const x = px(k.x) + 8 * dpr;
        const y = px(k.y) - 8 * dpr;
        const w = ctx.measureText(text).width + 6 * dpr;
        ctx.fillStyle = OVERLAY.labelBackground;
        ctx.fillRect(x - 3 * dpr, y - 8 * dpr, w, 16 * dpr);
        ctx.fillStyle = KEYPOINT_COLORS[k.name];
        ctx.fillText(text, x, y);
      }

      // Track label above the box.
      ctx.font = `600 ${13 * dpr}px "Inter Variable", sans-serif`;
      const label = trackLabel(d);
      const lw = ctx.measureText(label).width + 12 * dpr;
      const ly = Math.max(12 * dpr, px(by) - 12 * dpr);
      ctx.fillStyle = OVERLAY.labelBackground;
      ctx.fillRect(px(bx), ly - 10 * dpr, lw, 20 * dpr);
      ctx.fillStyle = OVERLAY.text;
      ctx.fillText(label, px(bx) + 6 * dpr, ly);

      if (d.distanceM !== undefined) {
        ctx.font = `${14 * dpr}px "Inter Variable", sans-serif`;
        ctx.fillStyle = OVERLAY.distance;
        ctx.fillText(
          distanceLabel(d.distanceM),
          px(bx) + 4 * dpr,
          px(by + bh) + 16 * dpr,
        );
      }
    }
  }
}
