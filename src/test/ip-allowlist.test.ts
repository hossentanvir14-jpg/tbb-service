import { describe, expect, it } from "vitest";
import { displayNetwork, ipAccessAllowed, ipMatches, normalizeClientIp, parseIpEntry } from "@/lib/ip-allowlist";

describe("IP allowlist entries", () => {
  it("accepts IPv4, IPv6 and CIDR ranges", () => {
    expect(parseIpEntry("103.219.162.242")).toMatchObject({ ok: true, network: "103.219.162.242" });
    expect(parseIpEntry("2001:DB8:0:0::1")).toMatchObject({ ok: true, network: "2001:db8::1" });
    expect(parseIpEntry("103.219.162.0/24")).toMatchObject({ ok: true, network: "103.219.162.0/24" });
    expect(parseIpEntry("2001:db8::/32")).toMatchObject({ ok: true, network: "2001:db8::/32" });
  });
  it("rejects invalid addresses and ranges with host bits set", () => {
    for (const bad of ["", "256.1.1.1", "1.2.3", "abc", "1.2.3.4/33", "10.0.0.5/24", "1::2::3"]) expect(parseIpEntry(bad).ok).toBe(false);
  });
  it("shows single addresses without /32 or /128", () => {
    expect(displayNetwork("103.219.162.242/32")).toBe("103.219.162.242");
    expect(displayNetwork("2001:db8::1/128")).toBe("2001:db8::1");
  });
});

describe("IP matching", () => {
  it("matches exact IPv4, IPv4 CIDR and IPv6 CIDR", () => {
    expect(ipMatches("103.219.162.242", "103.219.162.242")).toBe(true);
    expect(ipMatches("103.219.162.243", "103.219.162.242")).toBe(false);
    expect(ipMatches("103.219.162.9", "103.219.162.0/24")).toBe(true);
    expect(ipMatches("103.219.163.9", "103.219.162.0/24")).toBe(false);
    expect(ipMatches("2001:db8:abcd::5", "2001:db8::/32")).toBe(true);
    expect(ipMatches("2001:db9::5", "2001:db8::/32")).toBe(false);
  });
  it("never matches across IP versions and unwraps IPv4-mapped IPv6", () => {
    expect(ipMatches("::ffff:103.219.162.242", "103.219.162.242")).toBe(true);
    expect(normalizeClientIp("::ffff:103.219.162.242")).toBe("103.219.162.242");
    expect(normalizeClientIp("not-an-ip")).toBeNull();
  });
});

describe("IP access rule", () => {
  const entries = [{ network: "103.219.162.242", enabled: true }, { network: "103.192.159.140", enabled: false }];
  it("restriction ON: only enabled listed IPs pass", () => {
    expect(ipAccessAllowed({ restrictionOn: true, isOwner: false, ip: "103.219.162.242", entries })).toBe(true);
    expect(ipAccessAllowed({ restrictionOn: true, isOwner: false, ip: "103.192.159.140", entries })).toBe(false);
    expect(ipAccessAllowed({ restrictionOn: true, isOwner: false, ip: "8.8.8.8", entries })).toBe(false);
  });
  it("restriction ON: an undetected IP is denied", () => {
    expect(ipAccessAllowed({ restrictionOn: true, isOwner: false, ip: null, entries })).toBe(false);
  });
  it("the Owner passes from any IP; restriction OFF lets everyone through", () => {
    expect(ipAccessAllowed({ restrictionOn: true, isOwner: true, ip: "8.8.8.8", entries })).toBe(true);
    expect(ipAccessAllowed({ restrictionOn: false, isOwner: false, ip: "8.8.8.8", entries })).toBe(true);
  });
});
