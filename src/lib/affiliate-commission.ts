/** Commission in South African rand for an approved referral's position. */
export function commissionForReferralNumber(referralNumber: number): number {
  if (!Number.isInteger(referralNumber) || referralNumber < 1 || referralNumber > 100) {
    return 0;
  }

  return referralNumber <= 50 ? 100 : 200;
}