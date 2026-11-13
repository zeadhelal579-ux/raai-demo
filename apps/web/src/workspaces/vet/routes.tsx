import { type RouteObject } from "react-router-dom";
import { lazyWithPreload } from "../../app/routes/lazyWithPreload";
import { herdRoutes, lazyPage } from "../herdRoutes";

const DevicesPage = lazyWithPreload(
  () => import("../../features/devices/DevicesPage"),
);
const FarmsPage = lazyWithPreload(
  () => import("../../features/farms/FarmsPage"),
);
const FarmDetailPage = lazyWithPreload(
  () => import("../../features/farms/FarmDetailPage"),
);

export const vetRoutes: RouteObject[] = [
  ...herdRoutes("/vet"),
  // Farm setup: Vet only (spec §7.5, §7.6.4).
  lazyPage("/vet", "farms", FarmsPage),
  lazyPage("/vet", "farms/:farmId", FarmDetailPage),
  lazyPage("/vet", "devices", DevicesPage),
];
