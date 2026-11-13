import type { KeypointName } from "@raai/types";

/**
 * The detection overlay palette, taken from the reference frame S15 (spec
 * §7.8). These are the ONLY hex colors allowed outside theme.css: they
 * reproduce the model's own visualisation, drawn on a canvas, so they cannot
 * come from design tokens.
 */
export const OVERLAY = {
  box: "#00ff00",
  maskFill: "rgba(60, 90, 220, 0.42)",
  maskStroke: "#3b9cff",
  skeleton: "rgba(255, 255, 255, 0.75)",
  keypointOutline: "rgba(0, 0, 0, 0.85)",
  labelBackground: "rgba(0, 0, 0, 0.7)",
  distance: "#e3d25f",
  text: "#ffffff",
  /** Badge colors for the DOM badges above the picture. */
  badge: {
    // S15 uses #1fa51f, but white on it is only 3.25:1; this darker green reaches 4.5:1 (WCAG AA).
    posture: "#17802a",
    weight: "#1e48b2",
    depth: "#196191",
    poseConfidence: "#4b4a8a",
  },
  hudFps: "#bfde2c",
} as const;

export const KEYPOINT_COLORS: Record<KeypointName, string> = {
  wither: "#ffff00",
  f_girth_top: "#00ff00",
  f_girth_bot: "#00ff00",
  r_girth_top: "#00ffff",
  r_girth_bot: "#00ffff",
  height_top: "#ff0000",
  height_bot: "#ff0000",
  pinbone: "#ff00ff",
  shoulder: "#ffa500",
};

export const KEYPOINT_LABELS: Record<KeypointName, string> = {
  wither: "Wither",
  f_girth_top: "F.Girth Top",
  r_girth_top: "R.Girth Top",
  height_top: "Height Top",
  pinbone: "Pinbone",
  shoulder: "Shoulder",
  f_girth_bot: "F.Girth Bot",
  r_girth_bot: "R.Girth Bot",
  height_bot: "Height Bot",
};

/** Pairs joined by the thin white skeleton lines (spec §7.8). */
export const SKELETON_LINKS: Array<[KeypointName, KeypointName]> = [
  ["wither", "shoulder"],
  ["f_girth_top", "f_girth_bot"],
  ["r_girth_top", "r_girth_bot"],
  ["height_top", "height_bot"],
  ["wither", "pinbone"],
];
