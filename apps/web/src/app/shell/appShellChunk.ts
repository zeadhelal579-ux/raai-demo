import type { ComponentType } from "react";
import { lazyWithPreload } from "../routes/lazyWithPreload";

/**
 * The signed-in shell (top bar, sidebar, menus, tooltips and everything they pull in) is not
 * needed to draw /login, so it is its own chunk instead of part of the entry bundle every
 * visitor downloads first (spec §4.8 point 10: /login <= 250 kB gzip).
 */
let loaded: ComponentType<unknown> | null = null;

function load(): Promise<{ default: ComponentType<unknown> }> {
  return import("./AppShell").then((module) => {
    loaded = module.AppShell;
    return { default: module.AppShell };
  });
}

/** Used when the shell is first needed with the chunk not yet downloaded (a deep link). */
export const AppShellChunk = lazyWithPreload(load);

/**
 * The shell component itself once its chunk has been downloaded, otherwise null.
 *
 * `React.lazy` suspends for at least one tick even when the module is already in memory. Right
 * after signing in that tick would commit a loading skeleton instead of the shell, so a Tab
 * pressed immediately would miss "Skip to content" (the bug `flushSync` in the login page
 * exists to prevent). Rendering the loaded component directly commits the shell synchronously.
 */
export function loadedAppShell(): ComponentType<unknown> | null {
  return loaded;
}

/** Starts fetching the shell chunk. Safe to call repeatedly and never rejects. */
export function preloadAppShell(): Promise<unknown> {
  return load().catch(() => undefined);
}
