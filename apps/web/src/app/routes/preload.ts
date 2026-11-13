/**
 * Tiny registry so the sidebar and workspace tabs can warm a page's chunk
 * (`onPointerEnter` / `onFocus`, spec §4.2) without importing every page
 * component themselves. `routeConfig.tsx` registers each lazy page here.
 */
const preloaders = new Map<string, () => Promise<unknown>>();

export function registerPreload(
  path: string,
  preload: () => Promise<unknown>,
): void {
  preloaders.set(path, preload);
}

export function preloadRoute(path: string): void {
  // `/vet/cows/:cowId` style detail routes share the list route's prefix.
  const key = [...preloaders.keys()].find(
    (registered) => path === registered || path.startsWith(`${registered}/`),
  );
  if (key) void preloaders.get(key)?.();
}
