export const BUILDIN_PLATFORM_FEE_BASIS_POINTS = 500;
export const BUILDIN_CREATOR_PLATFORM_FEE_BASIS_POINTS = 0;

/** All monetary values are integer paise? No: this project stores INR whole-unit amounts. */
export function calculateCollaborationPricing(creatorCompensation: number, managementFee: number) {
  if (!Number.isSafeInteger(creatorCompensation) || creatorCompensation <= 0) {
    throw new Error("Creator compensation must be a positive whole INR amount.");
  }
  if (!Number.isSafeInteger(managementFee) || managementFee < 0) {
    throw new Error("Management fee must be a non-negative whole INR amount.");
  }
  const brandPlatformFee = Math.round((creatorCompensation * BUILDIN_PLATFORM_FEE_BASIS_POINTS) / 10_000);
  const creatorPlatformFee = 0;
  return {
    creatorCompensation,
    brandPlatformFee,
    creatorPlatformFee,
    managementFee,
    brandTotalBeforeTaxes: creatorCompensation + brandPlatformFee + managementFee,
    creatorNetBeforeTaxes: creatorCompensation,
    buildinGrossRevenueBeforeTaxes: brandPlatformFee + managementFee,
    currency: "INR" as const,
    feeRateBasisPoints: BUILDIN_PLATFORM_FEE_BASIS_POINTS,
  };
}
