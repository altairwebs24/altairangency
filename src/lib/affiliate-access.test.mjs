import { expect, test } from "bun:test";
import { canViewPartnerPricing } from "./affiliate-access.ts";

test("only approved partner accounts can view private project pricing", () => {
  expect(canViewPartnerPricing("approved")).toBe(true);
  expect(canViewPartnerPricing("pending")).toBe(false);
  expect(canViewPartnerPricing("rejected")).toBe(false);
});