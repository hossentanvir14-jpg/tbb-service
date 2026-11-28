import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  clearFailures,
  issueToken,
  lockedFor,
  MAX_FAILURES,
  passwordMatches,
  recordFailure,
  SESSION_HOURS,
  verifyToken,
} from "@/lib/bulk-admin.server";

beforeEach(() => {
  process.env["BULK_ADMIN_PASSWORD"] = "2425";
  process.env["BULK_ADMIN_SESSION_SECRET"] = "test-signing-secret-0123456789";
});
afterEach(() => {
  delete process.env["BULK_ADMIN_PASSWORD"];
  delete process.env["BULK_ADMIN_SESSION_SECRET"];
});

describe("bulk Excel/CSV admin gate", () => {
  it("accepts the configured password 2425 and rejects others", async () => {
    expect(await passwordMatches("2425")).toBe(true);
    expect(await passwordMatches("2426")).toBe(false);
    expect(await passwordMatches("")).toBe(false);
  });

  it("follows the configured password when it is changed", async () => {
    process.env["BULK_ADMIN_PASSWORD"] = "new-strong-pass";
    expect(await passwordMatches("2425")).toBe(false);
    expect(await passwordMatches("new-strong-pass")).toBe(true);
  });

  it("issues a token that is valid until it expires and rejects tampering", async () => {
    const now = Date.now();
    const { token, expiresAt } = await issueToken(now);
    expect(expiresAt).toBe(now + SESSION_HOURS * 3600_000);
    expect(await verifyToken(token, now + 1000)).toBe(true);
    expect(await verifyToken(token, expiresAt + 1)).toBe(false);
    const signatureStart = token.lastIndexOf(".") + 1;
    const tampered = token.slice(0, signatureStart) + (token[signatureStart] === "A" ? "B" : "A") + token.slice(signatureStart + 1);
    expect(await verifyToken(tampered, now)).toBe(false);
    expect(await verifyToken("", now)).toBe(false);
  });

  it("tokens stop working when the signing secret changes", async () => {
    const { token } = await issueToken();
    process.env["BULK_ADMIN_SESSION_SECRET"] = "rotated-secret-abcdefghijklmnop";
    expect(await verifyToken(token)).toBe(false);
  });

  it(`locks an IP after ${MAX_FAILURES} wrong passwords`, () => {
    const ip = "203.0.113.9";
    clearFailures(ip);
    const now = 1_000_000;
    for (let i = 1; i < MAX_FAILURES; i++) expect(recordFailure(ip, now)).toBe(MAX_FAILURES - i);
    expect(lockedFor(ip, now)).toBe(0);
    expect(recordFailure(ip, now)).toBe(0);
    expect(lockedFor(ip, now)).toBeGreaterThan(0);
    clearFailures(ip);
  });
});
