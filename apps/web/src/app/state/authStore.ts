import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Role, User } from "@raai/types";

/** What the login response carries — a subset of the full `User` (no `createdAt`/`lastLogin`). */
export type SessionUser = Pick<User, "id" | "email" | "role" | "fullName">;

export interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: SessionUser | null;
  isAuthenticated: boolean;
  /**
   * True after a signed-in session was ended by a failed token refresh (not by
   * the person choosing to sign out). Drives the "Your session expired" notice
   * on the login page. Not persisted.
   */
  sessionExpired: boolean;
  logIn: (params: {
    token: string;
    refreshToken: string;
    user: SessionUser;
  }) => void;
  /** Called by the axios interceptor after a silent refresh — token pair only, everything else is untouched. */
  setTokens: (token: string, refreshToken: string) => void;
  /** Keeps the signed-in identity (top-bar name, avatar) in step with a saved profile edit. */
  updateUser: (patch: Partial<SessionUser>) => void;
  /** The person chose to sign out. */
  logOut: () => void;
  /** A refresh failed. A no-op when nobody is signed in (a wrong password also 401s). */
  expireSession: () => void;
}

const signedOut = {
  token: null,
  refreshToken: null,
  user: null,
  isAuthenticated: false,
  sessionExpired: false,
} satisfies Pick<
  AuthState,
  "token" | "refreshToken" | "user" | "isAuthenticated" | "sessionExpired"
>;

/**
 * Single auth store for the merged app (spec §4.4). The three old per-app
 * `vet-dashboard-auth` / `research-portal-auth` / `admin-panel-auth` keys are
 * abandoned outright — everyone logs in again once under the new `raai-auth`
 * key, there is no migration path from the old ones.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      ...signedOut,
      logIn: ({ token, refreshToken, user }) =>
        set({
          token,
          refreshToken,
          user,
          isAuthenticated: true,
          sessionExpired: false,
        }),
      setTokens: (token, refreshToken) => set({ token, refreshToken }),
      updateUser: (patch) =>
        set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
      logOut: () => set(signedOut),
      expireSession: () => {
        if (get().isAuthenticated) set({ ...signedOut, sessionExpired: true });
      },
    }),
    {
      name: "raai-auth",
      version: __MOCKS__ ? 2 : 1,
      partialize: (state) => ({
        token: state.token,
        refreshToken: state.refreshToken,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
      migrate: () => signedOut,
    },
  ),
);

/** Convenience selector used by route guards and capability checks. */
export function useCurrentRole(): Role | null {
  return useAuthStore((s) => s.user?.role ?? null);
}
