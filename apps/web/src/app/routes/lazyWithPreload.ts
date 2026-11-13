import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * Spec §4.2. Sidebar items and workspace tabs call `page.preload()` on
 * `onPointerEnter` and `onFocus`, so the chunk is warm before the click.
 */
export function lazyWithPreload<T extends ComponentType<unknown>>(
  factory: () => Promise<{ default: T }>,
) {
  const Component = lazy(factory) as LazyExoticComponent<T> & {
    preload: () => Promise<unknown>;
  };
  Component.preload = factory;
  return Component;
}
