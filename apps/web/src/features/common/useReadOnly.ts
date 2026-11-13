import { useCapabilities } from "../../app/hooks/useCapabilities";

/**
 * True when the signed-in person can only look, never change anything here:
 * the Farm workspace (spec §7.9). Every write action on a shared page is
 * already hidden through `useCapabilities()`; this drives the matching
 * "Read-only" badge so the person knows why the buttons are absent.
 */
export function useReadOnly(): boolean {
  const caps = useCapabilities();
  return !caps.reviewAlerts && !caps.generateReports && !caps.correctDetections;
}
