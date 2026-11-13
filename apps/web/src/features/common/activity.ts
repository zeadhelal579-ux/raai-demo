import {
  BedDouble,
  Activity as ActivityIcon,
  Droplets,
  Footprints,
  Moon,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { ActivityKey } from "@raai/types";

/**
 * One place for how each activity looks (spec §5.1 palette, §5.5 icons).
 * Full class strings (never built dynamically) so Tailwind sees them.
 */
export const ACTIVITY_META: Record<
  ActivityKey,
  { icon: LucideIcon; text: string; bg: string }
> = {
  eating: { icon: Utensils, text: "text-act-eating", bg: "bg-act-eating" },
  drinking: {
    icon: Droplets,
    text: "text-act-drinking",
    bg: "bg-act-drinking",
  },
  standing: {
    icon: ActivityIcon,
    text: "text-act-standing",
    bg: "bg-act-standing",
  },
  walking: { icon: Footprints, text: "text-act-walking", bg: "bg-act-walking" },
  lying: { icon: BedDouble, text: "text-act-lying", bg: "bg-act-lying" },
  sleeping: { icon: Moon, text: "text-act-sleeping", bg: "bg-act-sleeping" },
};

/** The six activities in the order every table and legend uses. */
export const ACTIVITY_ORDER: ActivityKey[] = [
  "eating",
  "drinking",
  "standing",
  "walking",
  "lying",
  "sleeping",
];

/** Minutes as `h:mm` (mono columns), e.g. 270 → `4:30`. */
export function formatHoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}:${String(m).padStart(2, "0")}`;
}
