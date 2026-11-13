import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

/**
 * Started from each app's main.tsx when VITE_ENABLE_MOCKS=true (the default
 * in .env.development — see packages/mocks/README.md). Requires
 * public/mockServiceWorker.js to exist in the app calling start() -- copied
 * there from node_modules/msw/lib/mockServiceWorker.js at install time (see
 * the root package.json "postinstall" script).
 */
export const worker = setupWorker(...handlers);
