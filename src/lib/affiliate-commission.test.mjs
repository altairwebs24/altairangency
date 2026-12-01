import { expect, test } from "bun:test";
import { commissionForReferralNumber } from "./affiliate-commission.ts";

test("the first five converted referrals earn R50 each", () => {
  expect(commissionForReferralNumber(1)).toBe(50);
  expect(commissionForReferralNumber(5)).toBe(50);
});

test("the sixth and later converted referrals earn R100 each", () => {
  expect(commissionForReferralNumber(6)).toBe(100);
  expect(commissionForReferralNumber(101)).toBe(100);
});

test("invalid referral numbers do not earn commission", () => {
  expect(commissionForReferralNumber(0)).toBe(0);
  expect(commissionForReferralNumber(1.5)).toBe(0);
});