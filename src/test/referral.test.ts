import { describe, expect, it } from "vitest";

import { canEditDocument, canManageReferrals, roleDefaults } from "@/lib/access";
import { validateDocument } from "@/lib/cms-model";
import {
  DEFAULT_REFERRAL, earningsRows, isCampaignLive, monthlyEarnings, normalizePhone, rules, shouldShowPopup, summarizeReferrals, type ReferralRecord,
} from "@/lib/referral";

const R = rules(DEFAULT_REFERRAL);
const rec = (o: Partial<ReferralRecord>): ReferralRecord => ({
  id: Math.random().toString(36), employee_id: "E1", employee_name: "Rahim", employee_lob: "Voice", candidate_name: "C", candidate_phone: "01700000000",
  status: "certified", certification_date: "2026-11-05", reward_amount: null, payment_status: "unpaid", ...o,
});
const phone = (i: number) => `0171${String(i).padStart(7, "0")}`;

describe("referral rewards", () => {
  it("pays ৳350 per successful referral with a ৳2,000 bonus at 10 in a month", () => {
    expect(R).toEqual({ reward: 350, bonus: 2000, target: 10 });
  });
  it("earnings table matches the campaign: 1→350, 5→1,750, 9→3,150, 10→5,500", () => {
    expect(earningsRows(R).map((r) => [r.count, r.individual, r.bonus, r.total])).toEqual([
      [1, 350, 0, 350], [5, 1750, 0, 1750], [9, 3150, 0, 3150], [10, 3500, 2000, 5500],
    ]);
  });
  it("9 referrals earn no bonus", () => {
    expect(monthlyEarnings(9, R).bonus).toBe(0);
  });
  it("only certified referrals count, grouped by certification month", () => {
    const records = [
      ...Array.from({ length: 10 }, (_, i) => rec({ candidate_phone: phone(i) })),
      rec({ candidate_phone: phone(20), status: "pending", certification_date: null }),
      rec({ candidate_phone: phone(21), status: "rejected", certification_date: null }),
      rec({ candidate_phone: phone(22), certification_date: "2026-12-01" }),
    ];
    const s = summarizeReferrals(records, R);
    const nov = s.find((x) => x.month === "2026-11");
    expect(nov?.successful).toBe(10);
    expect(nov?.total).toBe(5500);
    expect(s.find((x) => x.month === "2026-12")?.total).toBe(350);
  });
  it("10 referrals split across two months earn no bonus", () => {
    const records = Array.from({ length: 10 }, (_, i) => rec({ candidate_phone: phone(i), certification_date: i < 5 ? "2026-10-30" : "2026-11-02" }));
    expect(summarizeReferrals(records, R).every((x) => !x.bonusEligible)).toBe(true);
  });
  it("a duplicate candidate counts once", () => {
    const s = summarizeReferrals([rec({ candidate_phone: "01712345678" }), rec({ candidate_phone: "+8801712345678" })], R);
    expect(s[0]?.successful).toBe(1);
  });
  it("normalizes Bangladeshi mobile numbers", () => {
    expect(normalizePhone("+880 1712-345678")).toBe("01712345678");
    expect(normalizePhone("12345")).toBeNull();
  });
});

describe("campaign visibility", () => {
  it("keeps the campaign enabled without an automatic popup for new or returning visitors", () => {
    expect(DEFAULT_REFERRAL.enabled).toBe(true);
    expect(DEFAULT_REFERRAL.showShortcut).toBe(true);
    expect(shouldShowPopup(DEFAULT_REFERRAL, null, "2026-11-25")).toBe(false);
    expect(shouldShowPopup(DEFAULT_REFERRAL, "2026-11-24", "2026-11-25")).toBe(false);
  });
  it("respects on/off and start/end dates", () => {
    expect(isCampaignLive({ enabled: true, startDate: "", endDate: "" }, "2026-11-22")).toBe(true);
    expect(isCampaignLive({ enabled: false, startDate: "", endDate: "" }, "2026-11-22")).toBe(false);
    expect(isCampaignLive({ enabled: true, startDate: "2026-12-01", endDate: "" }, "2026-11-22")).toBe(false);
    expect(isCampaignLive({ enabled: true, startDate: "", endDate: "2026-11-21" }, "2026-11-22")).toBe(false);
  });
  it("announcement shows once per calendar day after dismissal", () => {
    const cfg = { enabled: true, startDate: "", endDate: "", showPopup: true };
    expect(shouldShowPopup(cfg, null, "2026-11-22")).toBe(true);
    expect(shouldShowPopup(cfg, "2026-11-22", "2026-11-22")).toBe(false);
    expect(shouldShowPopup(cfg, "2026-11-21", "2026-11-22")).toBe(true);
  });
  it("interviews are closed on Friday", () => {
    expect(DEFAULT_REFERRAL.closedDays).toEqual(["Friday"]);
  });
});

describe("referral permissions", () => {
  it("only Super Admins and Admins manage referral records by default", () => {
    expect(canManageReferrals("super_admin", [])).toBe(true);
    expect(canManageReferrals("content_admin", roleDefaults.content_admin)).toBe(true);
    expect(canManageReferrals("editor", roleDefaults.editor)).toBe(false);
    expect(canManageReferrals("viewer", roleDefaults.viewer)).toBe(false);
    expect(canManageReferrals(null, [])).toBe(false);
  });
  it("viewers cannot edit the campaign", () => {
    expect(canEditDocument("viewer", roleDefaults.viewer, "referral")).toBe(false);
    expect(canEditDocument("content_admin", roleDefaults.content_admin, "referral")).toBe(true);
  });
  it("rejects a non-numeric reward amount", () => {
    expect(() => validateDocument("referral", { ...DEFAULT_REFERRAL, rewardAmount: "abc" })).toThrow();
    expect(() => validateDocument("referral", DEFAULT_REFERRAL)).not.toThrow();
  });
});
