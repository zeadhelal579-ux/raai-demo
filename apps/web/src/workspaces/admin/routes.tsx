import { Navigate, type RouteObject } from "react-router-dom";
import { lazyWithPreload } from "../../app/routes/lazyWithPreload";
import { lazyPage } from "../herdRoutes";

/** Admin workspace routes (spec §4.2). Every page loads on demand. */
const Users = lazyWithPreload(() => import("./pages/Users"));
const EdgeDevices = lazyWithPreload(() => import("./pages/EdgeDevices"));
const CameraConfig = lazyWithPreload(() => import("./pages/CameraConfig"));
const SystemLogs = lazyWithPreload(() => import("./pages/SystemLogs"));
const RoleManagement = lazyWithPreload(() => import("./pages/RoleManagement"));
const AuditTrailPage = lazyWithPreload(() => import("./pages/AuditTrail"));

export const adminRoutes: RouteObject[] = [
  { index: true, element: <Navigate to="users" replace /> },
  lazyPage("/admin", "users", Users),
  lazyPage("/admin", "devices", EdgeDevices),
  lazyPage("/admin", "cameras", CameraConfig),
  lazyPage("/admin", "logs", SystemLogs),
  lazyPage("/admin", "roles", RoleManagement),
  lazyPage("/admin", "audit", AuditTrailPage),
];
