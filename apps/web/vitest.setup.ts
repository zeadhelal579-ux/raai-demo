import "@testing-library/jest-dom/vitest";

// jsdom has no ResizeObserver; Recharts' <ResponsiveContainer> needs one to
// mount at all. A no-op stub is the standard fix (charts render at 0×0 in
// jsdom regardless — that's fine, unit tests assert accessible structure,
// not pixel layout).
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
}
