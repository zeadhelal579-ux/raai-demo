import type {
  ClipOverlay,
  Detection,
  Keypoint,
  KeypointName,
} from "@raai/types";
import seed from "./overlay-seed.json";
import { MEDIA, mockClipSource, mockClips } from "./herd";
import { createRng, gaussian, round1 } from "./rng";

/**
 * Simulated per-frame detections for the recorded clips (spec §8.5). The
 * shape is exactly `ClipOverlay` (Appendix B), so real model output can
 * replace this without touching the Screen page. Every bbox in the seed file
 * is `[xmin, ymin, xmax, ymax]`; `Detection.bbox` is `[x, y, width, height]`,
 * converted once, here.
 */

type Box = [number, number, number, number];

interface Keyframe {
  t: number;
  bboxPx: number[];
}

/** Linear interpolation of the hand-estimated keyframes (clamped at both ends). */
function interpolateBox(keyframes: Keyframe[], t: number): Box {
  const sorted = [...keyframes].sort((a, b) => a.t - b.t);
  if (t <= sorted[0].t) return sorted[0].bboxPx.slice(0, 4) as Box;
  const last = sorted[sorted.length - 1];
  if (t >= last.t) return last.bboxPx.slice(0, 4) as Box;
  const nextIndex = sorted.findIndex((k) => k.t >= t);
  const a = sorted[nextIndex - 1];
  const b = sorted[nextIndex];
  const f = (t - a.t) / (b.t - a.t);
  return a.bboxPx.slice(0, 4).map((v, i) => v + (b.bboxPx[i] - v) * f) as Box;
}

function toXywh(box: Box): [number, number, number, number] {
  return [box[0], box[1], box[2] - box[0], box[3] - box[1]];
}

function ellipsePolygon(
  bbox: [number, number, number, number],
  frame: number,
  rxScale: number,
  ryScale: number,
): Array<[number, number]> {
  const [x, y, w, h] = bbox;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return Array.from({ length: 24 }, (_, k) => {
    const angle = (k / 24) * Math.PI * 2;
    const wobble = 1 + 0.02 * Math.sin(k * 1.7 + frame * 0.11);
    return [
      round1(cx + Math.cos(angle) * w * rxScale * wobble),
      round1(cy + Math.sin(angle) * h * ryScale * wobble),
    ];
  });
}

/** Gaussian jitter bounded at 1.5 sigma, so a keypoint never strays visibly. */
function jitter(rng: () => number, sigma: number): number {
  return Math.max(-1.5 * sigma, Math.min(1.5 * sigma, gaussian(rng) * sigma));
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

function buildStanding(who: { animalId: string; tagId: string }): Detection[] {
  const v2 = seed.clips.V2;
  const frames = MEDIA.V2.frameCount;
  const fps = MEDIA.V2.fps;
  const order = v2.keypointOrder as KeypointName[];
  const norm = v2.keypointsNorm as Record<string, number[]>;
  const conf = v2.keypointConfidence as Record<string, number>;
  const sigma = v2.generation.keypointJitterPxSigma;
  const reference = v2.referenceReadout;

  // The hand-estimated keyframe nearest the reference frame IS the reference box,
  // so frame 46 reproduces screenshot S16 exactly (everything else interpolates).
  const referenceT = v2.referenceFrame / fps;
  const keyframes = v2.bboxKeyframes as Keyframe[];
  const nearest = keyframes.reduce((best, k) =>
    Math.abs(k.t - referenceT) < Math.abs(best.t - referenceT) ? k : best,
  );
  const v2Keyframes: Keyframe[] = keyframes.map((k) =>
    k === nearest ? { t: referenceT, bboxPx: v2.referenceBBoxPx } : k,
  );

  let smoothed = reference.weightKg;
  return Array.from({ length: frames }, (_, frame): Detection => {
    const rng = createRng(v2.generation.prngSeed + frame);
    const t = frame / fps;
    const bbox = toXywh(interpolateBox(v2Keyframes, t));
    const [bx, by, bw, bh] = bbox;

    const keypoints: Keypoint[] = order.map((name) => ({
      name,
      x: round1(bx + norm[name][0] * bw + jitter(rng, sigma)),
      y: round1(by + norm[name][1] * bh + jitter(rng, sigma)),
      score: Math.min(1, conf[name]),
    }));

    const raw =
      reference.weightKg + gaussian(rng) * v2.generation.weightNoiseKgSigma;
    smoothed += 0.15 * (raw - smoothed);
    const weightKg = round1(clamp(smoothed, 176.2, 177.4));
    const distance = Math.round((2.57 + jitter(rng, 0.01)) * 100) / 100;

    return {
      frame,
      t: Math.round(t * 1000) / 1000,
      trackId: "R001",
      animalId: who.animalId,
      tagId: who.tagId,
      bbox,
      maskPolygon: ellipsePolygon(bbox, frame, 0.46, 0.44),
      keypoints,
      posture: "STANDING",
      activity: "eating",
      weightKg,
      depthM: distance,
      distanceM: distance,
      poseConfidence:
        Math.round((reference.poseConf + jitter(rng, 0.004)) * 1000) / 1000,
      segConfidence: reference.segConf,
    };
  });
}

function buildLying(who: { animalId: string; tagId: string }): Detection[] {
  const v1 = seed.clips.V1;
  const frames = MEDIA.V1.frameCount;
  const fps = MEDIA.V1.fps;
  const base = v1.bboxPx as Box;
  const sigma = v1.generation.bboxJitterPxSigma;
  return Array.from({ length: frames }, (_, frame): Detection => {
    const rng = createRng(v1.generation.prngSeed + frame);
    // Jitter each source value (xmin, ymin, xmax, ymax) BEFORE converting.
    const jittered = base.map((v) => v + jitter(rng, sigma)) as Box;
    const bbox = toXywh(jittered);
    return {
      frame,
      t: Math.round((frame / fps) * 1000) / 1000,
      trackId: "R001",
      animalId: who.animalId,
      tagId: who.tagId,
      bbox,
      maskPolygon: ellipsePolygon(bbox, frame, 0.46, 0.4),
      keypoints: [],
      posture: "LYING",
      activity: "lying",
      weightRejectedReason: "not_standing",
      poseConfidence: v1.readout.poseConf,
      segConfidence: v1.readout.segConf,
    };
  });
}

const cache = new Map<string, ClipOverlay>();

/** Memoised per clip (spec §8.5). `undefined` when the clip does not exist. */
export function buildOverlay(clipId: string): ClipOverlay | undefined {
  const cached = cache.get(clipId);
  if (cached) return cached;
  const clip = mockClips.find((c) => c.id === clipId);
  const source = mockClipSource[clipId];
  if (!clip || !source) return undefined;

  const detections =
    source.media === "V2" ? buildStanding(source) : buildLying(source);
  const overlay: ClipOverlay = {
    clipId,
    fps: clip.fps,
    frameCount: clip.frameCount,
    detections,
    simulated: true,
  };
  cache.set(clipId, overlay);
  return overlay;
}
