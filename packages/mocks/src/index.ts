export * from "./fixtures";
export * from "./handlers";

// Note: the MSW browser worker lives in a separate "./browser" entry point
// (packages/mocks/src/browser.ts), not re-exported here. It touches
// browser-only APIs (navigator.serviceWorker), so importing it from a Node
// context (Vitest, this package's own tests) would throw immediately.
// Apps import it explicitly via `import("@raai/mocks/browser")`.
