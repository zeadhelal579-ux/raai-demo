/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CLOUD_API_URL: string;
  readonly VITE_NOTIFICATIONS_HUB_URL: string;
  /** "true" enables the MSW mock API layer — see @raai/mocks and main.tsx. */
  readonly VITE_ENABLE_MOCKS: string;
  /** Where "Open Grafana" on the System logs page points (optional). */
  readonly VITE_GRAFANA_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/**
 * Bundler constants injected by vite.config.ts `define` (see the comment there).
 * `__DEV_TOOLS__`: dev server or `--mode e2e` build. `__MOCKS__`: the same, with VITE_ENABLE_MOCKS=true.
 */
declare const __DEV_TOOLS__: boolean;
declare const __MOCKS__: boolean;
