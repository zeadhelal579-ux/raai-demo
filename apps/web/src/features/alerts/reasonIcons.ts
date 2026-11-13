import {
  Activity,
  Droplets,
  Eye,
  Footprints,
  Moon,
  Scale,
  TrendingDown,
  TrendingUp,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import type { AlertReasonCode } from "@raai/types";

/** One icon per reason code, so a card can be scanned before it is read (spec §7.6.2). */
export const REASON_ICON: Record<AlertReasonCode, LucideIcon> = {
  weight_drop: TrendingDown,
  weight_rise: TrendingUp,
  not_eating: Utensils,
  not_drinking: Droplets,
  low_sleep: Moon,
  lameness_suspected: Footprints,
  bloat_suspected: Activity,
  eye_infection_suspected: Eye,
  poor_body_condition: Scale,
};
