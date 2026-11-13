import { Navigate, type RouteObject } from "react-router-dom";
import { lazyWithPreload } from "../../app/routes/lazyWithPreload";
import { lazyPage } from "../herdRoutes";

/** Research workspace routes (spec §4.2). Every page loads on demand. */
const Experiments = lazyWithPreload(() => import("./pages/Experiments"));
const ExperimentDetail = lazyWithPreload(
  () => import("./pages/ExperimentDetail"),
);
const Datasets = lazyWithPreload(() => import("./pages/Datasets"));
const ModelRegistry = lazyWithPreload(() => import("./pages/ModelRegistry"));
const Analytics = lazyWithPreload(() => import("./pages/Analytics"));
const LabelingTool = lazyWithPreload(() => import("./pages/LabelingTool"));

export const researchRoutes: RouteObject[] = [
  { index: true, element: <Navigate to="experiments" replace /> },
  lazyPage("/research", "experiments", Experiments),
  lazyPage("/research", "experiments/:experimentId", ExperimentDetail),
  lazyPage("/research", "datasets", Datasets),
  lazyPage("/research", "models", ModelRegistry),
  lazyPage("/research", "analytics", Analytics),
  lazyPage("/research", "labeling", LabelingTool),
];
