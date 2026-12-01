export function canViewPartnerPricing(partnerStatus: string): boolean {
  return partnerStatus === "approved";
}