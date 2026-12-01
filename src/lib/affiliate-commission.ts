/** Commission in South African rand for an approved referral's position. */
export function commissionForReferralNumber(referralNumber: number): number {
  if (!Number.isInteger(referralNumber) || referralNumber < 1) {
    return 0;
  }

  return referralNumber <= 5 ? 50 : 100;
}

/** Total potential commission for a number of converted client referrals. */
export function totalCommissionForReferralCount(referralCount: number): number {
  if (!Number.isInteger(referralCount) || referralCount < 1) return 0;

  let total = 0;
  for (let referralNumber = 1; referralNumber <= referralCount; referralNumber += 1) {
    total += commissionForReferralNumber(referralNumber);
  }
  return total;
}