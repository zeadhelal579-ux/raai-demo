import { useWorkspacePath } from "../../app/hooks/useWorkspacePath";

/** Cow, report and alert links stay inside the workspace the person is in (Vet or Farm, spec §7.9). */
export function usePaths() {
  const base = useWorkspacePath();
  return {
    base,
    cows: `${base}/cows`,
    cow: (id: string) => `${base}/cows/${id}`,
    alerts: `${base}/alerts`,
    reports: `${base}/reports`,
    report: (id: string) => `${base}/reports/${id}`,
    screen: `${base}/screen`,
    devices: `${base}/devices`,
  };
}
