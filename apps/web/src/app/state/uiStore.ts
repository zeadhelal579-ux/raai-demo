import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WorkspaceId } from "@raai/types";
import { applyDocumentDirection, type SupportedLanguage } from "@raai/i18n";
import i18next from "i18next";

export type ScreenLayerKey =
  "boxes" | "keypoints" | "skeleton" | "mask" | "labels" | "hud";
export type ScreenLayers = Record<ScreenLayerKey, boolean>;

const DEFAULT_SCREEN_LAYERS: ScreenLayers = {
  boxes: true,
  keypoints: true,
  skeleton: true,
  mask: true,
  labels: true,
  hud: true,
};

export interface UiState {
  language: SupportedLanguage;
  sidebarCollapsed: boolean;
  lastRouteByWorkspace: Partial<Record<WorkspaceId, string>>;
  /** Screen page layers panel: Boxes/Keypoints/Skeleton/Mask/Labels/HUD, all on by default (spec §7.8). */
  screenLayers: ScreenLayers;
  setLanguage: (language: SupportedLanguage) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  rememberRoute: (workspace: WorkspaceId, path: string) => void;
  setScreenLayer: (key: ScreenLayerKey, value: boolean) => void;
}

interface PersistedUiState {
  language: SupportedLanguage;
  sidebarCollapsed: boolean;
  lastRouteByWorkspace: Partial<Record<WorkspaceId, string>>;
  screenLayers: ScreenLayers;
}

/** Spec §4.4: no `theme` field — dark is the only theme, so there is nothing to persist for it. */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      language: "en",
      // Spec §4.3: collapsed by default when the viewport is below 1024 px on a
      // first visit. A persisted value (any later visit) overrides this.
      sidebarCollapsed:
        typeof window !== "undefined" && window.innerWidth < 1024,
      lastRouteByWorkspace: {},
      screenLayers: DEFAULT_SCREEN_LAYERS,
      setLanguage: (language) => {
        set({ language });
        // i18next drives `t()`; applyDocumentDirection drives <html lang/dir>.
        // Both run here so every call site (LanguageToggle, tests) stays in
        // sync with no reload, per this phase's own exit criterion.
        void i18next.changeLanguage(language);
        applyDocumentDirection(language);
      },
      toggleSidebar: () =>
        set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      rememberRoute: (workspace, path) =>
        set((s) => ({
          lastRouteByWorkspace: {
            ...s.lastRouteByWorkspace,
            [workspace]: path,
          },
        })),
      setScreenLayer: (key, value) =>
        set((s) => ({ screenLayers: { ...s.screenLayers, [key]: value } })),
    }),
    {
      name: "raai-ui",
      version: 1,
      partialize: (state): PersistedUiState => ({
        language: state.language,
        sidebarCollapsed: state.sidebarCollapsed,
        lastRouteByWorkspace: state.lastRouteByWorkspace,
        screenLayers: state.screenLayers,
      }),
      migrate: (): PersistedUiState => ({
        language: "en",
        sidebarCollapsed: false,
        lastRouteByWorkspace: {},
        screenLayers: DEFAULT_SCREEN_LAYERS,
      }),
    },
  ),
);
