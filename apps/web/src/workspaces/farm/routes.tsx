import { type RouteObject } from "react-router-dom";
import { herdRoutes } from "../herdRoutes";

/** Same pages as Vet, read-only; no Farms or Devices (spec §7.9). */
export const farmRoutes: RouteObject[] = herdRoutes("/farm");
