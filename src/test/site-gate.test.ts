import { describe, expect, it } from "vitest";
import { forbiddenHtml, readCookie, signOwnerPass, verifyOwnerPass } from "@/lib/site-gate";

const SECRET = "test-secret-value-1234567890";
const OWNER = "11111111-1111-1111-1111-111111111111";
const now = Date.UTC(2026, 10, 27, 12);

describe("Owner pass cookie", () => {
  it("is accepted for the current Owner before it expires", async () => {
    const v = await signOwnerPass(SECRET, OWNER, now);
    expect(await verifyOwnerPass(SECRET, v, OWNER, now + 60_000)).toBe(true);
  });
  it("expires after 12 hours", async () => {
    const v = await signOwnerPass(SECRET, OWNER, now);
    expect(await verifyOwnerPass(SECRET, v, OWNER, now + 12 * 3600_000 + 1000)).toBe(false);
  });
  it("is refused for any account other than the Owner", async () => {
    const v = await signOwnerPass(SECRET, OWNER, now);
    expect(await verifyOwnerPass(SECRET, v, "22222222-2222-2222-2222-222222222222", now)).toBe(false);
  });
  it("is refused when edited or signed with another key", async () => {
    const v = await signOwnerPass(SECRET, OWNER, now);
    const [u, , sig] = v.split(".");
    expect(await verifyOwnerPass(SECRET, `${u}.9999999999.${sig}`, OWNER, now)).toBe(false);
    expect(await verifyOwnerPass("other-secret-value-0987654321", v, OWNER, now)).toBe(false);
  });
  it("reads the cookie by exact name", () => {
    expect(readCookie("a=1; pkg_owner_pass=x.y.z; b=2", "pkg_owner_pass")).toBe("x.y.z");
    expect(readCookie("xpkg_owner_pass=1", "pkg_owner_pass")).toBeNull();
  });
});

describe("403 page", () => {
  it("contains no scripts or stylesheets of the app", () => {
    const html = forbiddenHtml();
    expect(html).not.toMatch(/<script|<link/i);
  });
});
