import type { Role } from "@raai/types";

/** `ADMIN` and `VET` share the Vet workspace landing; `FARMER` and `RESEARCHER` get their own (spec §4.2). */
export function landing(role: Role): string {
  switch (role) {
    case "FARMER":
      return "/farm/dashboard";
    case "RESEARCHER":
      return "/research/experiments";
    case "ADMIN":
    case "VET":
    default:
      return "/vet/dashboard";
  }
}
