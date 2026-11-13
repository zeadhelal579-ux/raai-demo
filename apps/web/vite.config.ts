import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { configDefaults, defineConfig } from "vitest/config";
import { loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Files that exist in `public/` so development, E2E and demo builds can run
 * with no backend: the MSW service worker and the sample videos, posters and labeling frames
 * the mock API points at (about 6.6 MB together). Nothing in a real build references them, so
 * a real build must not ship them. Vite copies all of `public/` unconditionally, hence this
 * plugin removes them from the output folder after the copy.
 */
const MOCK_ONLY_PUBLIC_FILES = ["mockServiceWorker.js", "mock-media"];

function stripMockPublicAssets(): Plugin {
  let outDir = "";
  return {
    name: "raai:strip-mock-public-assets",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      for (const name of MOCK_ONLY_PUBLIC_FILES) {
        rmSync(resolve(outDir, name), { recursive: true, force: true });
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");

  // Developer-only features exist in the dev server and in the explicit `e2e` build mode,
  // and nowhere else. Defined as bundler constants (not read through an imported variable)
  // because only a literal `if (false)` at the use site lets the bundler drop the dead
  // branch together with the modules only it imports: the mock API, its fixtures, the
  // /__ui gallery and the React Query devtools. Verified by grepping a production build.
  const devTools = command === "serve" || mode === "e2e";
  const mocks = mode === "demo" ||
    (devTools && env.VITE_ENABLE_MOCKS === "true");

  return {
    plugins: [react(), tailwindcss(), ...(mocks ? [] : [stripMockPublicAssets()])],
    define: {
      __DEV_TOOLS__: JSON.stringify(devTools),
      __MOCKS__: JSON.stringify(mocks),
    },
    server: {
      port: 5173,
    },
    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./vitest.setup.ts"],
      exclude: [...configDefaults.exclude, "e2e/**"],
    },
  };
});
