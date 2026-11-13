import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initI18n } from "@raai/i18n";
import { useUiStore } from "./uiStore";

// setLanguage drives the real i18next instance (see initI18n's doc comment in
// packages/i18n) — initialize it once so that call has something to act on,
// the same as main.tsx does at real app boot.
beforeAll(() => {
  initI18n("en");
});

describe("uiStore", () => {
  beforeEach(() => {
    useUiStore.setState({
      language: "en",
      sidebarCollapsed: false,
      lastRouteByWorkspace: {},
      screenLayers: {
        boxes: true,
        keypoints: true,
        skeleton: true,
        mask: true,
        labels: true,
        hud: true,
      },
    });
  });

  it("setLanguage updates the store and the document direction together, no reload", () => {
    useUiStore.getState().setLanguage("ar");
    expect(useUiStore.getState().language).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.lang).toBe("ar");

    useUiStore.getState().setLanguage("en");
    expect(document.documentElement.dir).toBe("ltr");
  });

  it("toggleSidebar flips sidebarCollapsed", () => {
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
  });

  it("rememberRoute stores the last path per workspace without disturbing the others", () => {
    useUiStore.getState().rememberRoute("vet", "/vet/predictions");
    useUiStore.getState().rememberRoute("research", "/research/datasets");
    expect(useUiStore.getState().lastRouteByWorkspace).toEqual({
      vet: "/vet/predictions",
      research: "/research/datasets",
    });
  });

  it("setScreenLayer toggles exactly one layer, all six on by default", () => {
    expect(useUiStore.getState().screenLayers).toEqual({
      boxes: true,
      keypoints: true,
      skeleton: true,
      mask: true,
      labels: true,
      hud: true,
    });
    useUiStore.getState().setScreenLayer("mask", false);
    expect(useUiStore.getState().screenLayers.mask).toBe(false);
    expect(useUiStore.getState().screenLayers.boxes).toBe(true);
  });
});
