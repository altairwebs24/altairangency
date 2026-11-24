import { expect, test } from "bun:test";
import { commissionForReferralNumber } from "./affiliate-commission.ts";

test("partner commission follows the stated 50/100 referral tiers", () => {
  expect(commissionForReferralNumber(1)).toBe(100);
  expect(commissionForReferralNumber(50)).toBe(100);
  expect(commissionForReferralNumber(51)).toBe(200);
  expect(commissionForReferralNumber(100)).toBe(200);
  expect(commissionForReferralNumber(101)).toBe(0);
});