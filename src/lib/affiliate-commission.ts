/** Commission in South African rand for an approved referral's position. */
export function commissionForReferralNumber(referralNumber: number): number {
  if (!Number.isInteger(referralNumber) || referralNumber < 1) {
    return 0;
  }

  return referralNumber <= 5 ? 50 : 100;
}