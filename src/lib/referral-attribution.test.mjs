import { expect, test } from "bun:test";
import { createSavedReferral, referralHasExpired } from "./referral-attribution.ts";

test("a referral code is stored for exactly 60 days with its capture timestamp", () => {
  const saved = createSavedReferral("ab12cd34", 1000);

  expect(saved.code).toBe("AB12CD34");
  expect(saved.capturedAt).toBe(new Date(1000).toISOString());
  expect(saved.expiresAt).toBe(1000 + 60 * 24 * 60 * 60 * 1000);
});

test("a saved referral expires at the 60-day boundary", () => {
  const saved = createSavedReferral("ab12cd34", 1000);

  expect(referralHasExpired(saved.expiresAt, saved.expiresAt - 1)).toBe(false);
  expect(referralHasExpired(saved.expiresAt, saved.expiresAt)).toBe(true);
});