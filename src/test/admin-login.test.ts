import { beforeEach, describe, expect, it, vi } from "vitest";
import { establishAdminSession, loginErrorMessage, LOGIN_UNAVAILABLE, readRememberedEmail, rememberAdminEmail } from "@/lib/admin-login";

describe("existing admin session establishment", () => {
  const session = { accessToken: "diagnostic-access-token", refreshToken: "diagnostic-refresh-token" };
  function steps() {
    return {
      install: vi.fn().mockResolvedValue(undefined),
      verifyNetwork: vi.fn().mockResolvedValue({ allowed: true }),
      verifyUser: vi.fn().mockResolvedValue({ email: "admin@example.invalid" }),
      clearLocalSession: vi.fn().mockResolvedValue(undefined),
    };
  }
  it("validates the network and authenticated user before accepting a session", async () => {
    const flow = steps();
    const user = await establishAdminSession(session, flow);
    expect(user.email).toBe("admin@example.invalid");
    expect(flow.install).toHaveBeenCalledWith(session);
    expect(flow.install.mock.invocationCallOrder[0]).toBeLessThan(flow.verifyNetwork.mock.invocationCallOrder[0] ?? 0);
    expect(flow.verifyNetwork.mock.invocationCallOrder[0]).toBeLessThan(flow.verifyUser.mock.invocationCallOrder[0] ?? 0);
    expect(flow.clearLocalSession).not.toHaveBeenCalled();
  });
  it("clears only the attempted local session if installation fails", async () => {
    const flow = steps();
    flow.install.mockRejectedValue(new Error("Storage unavailable"));
    await expect(establishAdminSession(session, flow)).rejects.toThrow("Storage unavailable");
    expect(flow.verifyNetwork).not.toHaveBeenCalled();
    expect(flow.clearLocalSession).toHaveBeenCalledOnce();
  });
  it("does not accept a session on an unauthorized network", async () => {
    const flow = steps();
    flow.verifyNetwork.mockRejectedValue(new Error("Access Restricted"));
    await expect(establishAdminSession(session, flow)).rejects.toThrow("Access Restricted");
    expect(flow.verifyUser).not.toHaveBeenCalled();
    expect(flow.clearLocalSession).toHaveBeenCalledOnce();
  });
  it("rejects missing authenticated users and cleans up the failed session", async () => {
    const flow = steps();
    flow.verifyUser.mockResolvedValue(null);
    await expect(establishAdminSession(session, flow)).rejects.toThrow("could not be verified");
    expect(flow.clearLocalSession).toHaveBeenCalledOnce();
  });
  it("preserves the original failure when cleanup also fails", async () => {
    const flow = steps();
    flow.verifyUser.mockRejectedValue(new Error("Invalid session"));
    flow.clearLocalSession.mockRejectedValue(new Error("Cleanup unavailable"));
    await expect(establishAdminSession(session, flow)).rejects.toThrow("Invalid session");
  });
});

describe("login error classification", () => {
  it("distinguishes invalid credentials from a service outage", () => {
    expect(loginErrorMessage({ code: "invalid_credentials", status: 400 })).not.toBe(LOGIN_UNAVAILABLE);
    expect(loginErrorMessage({ status: 530, message: "error code: 1016" })).toBe(LOGIN_UNAVAILABLE);
  });
  it("classifies network failures as unavailable rather than credential or network-permission failures", () => {
    expect(loginErrorMessage(new TypeError("Failed to fetch"))).toBe(LOGIN_UNAVAILABLE);
  });
  it("keeps confirmation and rate-limit failures distinct", () => {
    expect(loginErrorMessage({ code: "email_not_confirmed" })).not.toBe(loginErrorMessage({ status: 429 }));
  });
});

describe("optional remembered email", () => {
  beforeEach(() => { window.localStorage.clear(); vi.restoreAllMocks(); });
  it("remembers only the email and forgets it on request", () => {
    rememberAdminEmail("admin@example.invalid");
    expect(readRememberedEmail()).toBe("admin@example.invalid");
    expect(window.localStorage.length).toBe(1);
    rememberAdminEmail(null);
    expect(readRememberedEmail()).toBeNull();
  });
  it("storage restrictions cannot fail login", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("Unavailable"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Unavailable"); });
    expect(readRememberedEmail()).toBeNull();
    expect(() => rememberAdminEmail("admin@example.invalid")).not.toThrow();
  });
});