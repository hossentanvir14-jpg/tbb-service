import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ verify: vi.fn(), signOut: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signOut: mocks.signOut } } }));
vi.mock("@/lib/ip-allowlist.functions", () => ({ verifyIpAccess: mocks.verify }));
import { ensureIpAccess, IP_RESTRICTED_MESSAGE } from "@/lib/ip-access";
import { LOGIN_UNAVAILABLE } from "@/lib/admin-login";

beforeEach(() => { vi.clearAllMocks(); mocks.signOut.mockResolvedValue({ error: null }); });
it("a backend outage denies access without revoking an existing session", async () => {
  mocks.verify.mockResolvedValue({ allowed: false, reason: "error", ip: null });
  await expect(ensureIpAccess("session")).rejects.toThrow(LOGIN_UNAVAILABLE);
  expect(mocks.signOut).not.toHaveBeenCalled();
});
it("an explicit unauthorized network still signs out and denies access", async () => {
  mocks.verify.mockResolvedValue({ allowed: false, reason: "not_listed", ip: null });
  await expect(ensureIpAccess("session")).rejects.toThrow(IP_RESTRICTED_MESSAGE);
  expect(mocks.signOut).toHaveBeenCalledOnce();
});
it("an authorized session continues normally", async () => {
  mocks.verify.mockResolvedValue({ allowed: true, reason: "listed", ip: "192.0.2.1" });
  await expect(ensureIpAccess("sign_in")).resolves.toMatchObject({ allowed: true });
  expect(mocks.signOut).not.toHaveBeenCalled();
});