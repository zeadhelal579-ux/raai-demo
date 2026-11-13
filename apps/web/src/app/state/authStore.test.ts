import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore, type SessionUser } from "./authStore";

const USER: SessionUser = { id: "u1", email: "vet@raai.app", role: "VET" };

describe("authStore", () => {
  beforeEach(() => {
    useAuthStore.setState({
      token: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
      sessionExpired: false,
    });
  });

  it("logIn sets the token pair, the user and isAuthenticated together", () => {
    useAuthStore
      .getState()
      .logIn({ token: "t1", refreshToken: "r1", user: USER });
    const state = useAuthStore.getState();
    expect(state).toMatchObject({
      token: "t1",
      refreshToken: "r1",
      user: USER,
      isAuthenticated: true,
    });
  });

  it("logOut clears every field back to the initial state", () => {
    useAuthStore
      .getState()
      .logIn({ token: "t1", refreshToken: "r1", user: USER });
    useAuthStore.getState().logOut();
    const state = useAuthStore.getState();
    expect(state).toMatchObject({
      token: null,
      refreshToken: null,
      user: null,
      isAuthenticated: false,
    });
  });

  it("setTokens updates only the token pair, leaving the signed-in user untouched", () => {
    useAuthStore
      .getState()
      .logIn({ token: "t1", refreshToken: "r1", user: USER });
    useAuthStore.getState().setTokens("t2", "r2");
    const state = useAuthStore.getState();
    expect(state.token).toBe("t2");
    expect(state.refreshToken).toBe("r2");
    expect(state.user).toEqual(USER);
    expect(state.isAuthenticated).toBe(true);
  });

  it("expireSession signs out AND flags the session as expired when someone was signed in", () => {
    useAuthStore
      .getState()
      .logIn({ token: "t1", refreshToken: "r1", user: USER });
    useAuthStore.getState().expireSession();
    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.token).toBeNull();
    expect(state.sessionExpired).toBe(true);
  });

  it("expireSession is a no-op when nobody is signed in (a wrong password also returns 401)", () => {
    useAuthStore.getState().expireSession();
    expect(useAuthStore.getState().sessionExpired).toBe(false);
  });

  it("logIn clears a previous expired flag, and an explicit logOut never sets it", () => {
    useAuthStore
      .getState()
      .logIn({ token: "t1", refreshToken: "r1", user: USER });
    useAuthStore.getState().expireSession();
    useAuthStore
      .getState()
      .logIn({ token: "t2", refreshToken: "r2", user: USER });
    expect(useAuthStore.getState().sessionExpired).toBe(false);
    useAuthStore.getState().logOut();
    expect(useAuthStore.getState().sessionExpired).toBe(false);
  });

  it("updateUser patches the signed-in identity and ignores the call when signed out", () => {
    useAuthStore.getState().updateUser({ fullName: "Nobody" });
    expect(useAuthStore.getState().user).toBeNull();

    useAuthStore
      .getState()
      .logIn({ token: "t1", refreshToken: "r1", user: USER });
    useAuthStore.getState().updateUser({ fullName: "Dr. New Name" });
    expect(useAuthStore.getState().user).toEqual({
      ...USER,
      fullName: "Dr. New Name",
    });
  });
});
