export const COMPLETE_PLAN_COMMISSION_CAP = 249.9;

/**
 * Checks whether a sale corresponds to the Complete VIP package (Doctor + Psychologist),
 * whose affiliate commission must be calculated exclusively over R$ 249,90
 * because the psychologist fee is settled separately.
 */
export function isCompletePackagePlan(opts: {
  planKey?: string;
  planName?: string;
  price?: number;
}): boolean {
  const key = (opts.planKey || '').trim().toLowerCase();
  if (key === 'complete' || key === 'completo' || key === '360') {
    return true;
  }

  const name = (opts.planName || '').trim().toLowerCase();
  if (
    name.includes('completo') ||
    name.includes('360') ||
    ((name.includes('médico') || name.includes('medico')) && name.includes('psic'))
  ) {
    return true;
  }

  if (typeof opts.price === 'number' && opts.price > COMPLETE_PLAN_COMMISSION_CAP + 0.01) {
    return true;
  }

  return false;
}

/**
 * Returns the monetary base over which affiliate commission is calculated.
 * For the Complete package (Doctor + Psychologist), the base is capped at R$ 249,90.
 */
export function getCommissionBaseAmount(opts: {
  paidPrice: number;
  planKey?: string;
  planName?: string;
}): number {
  const price = Math.max(0, Number(opts.paidPrice || 0));
  if (isCompletePackagePlan({ planKey: opts.planKey, planName: opts.planName, price })) {
    return Number(Math.min(price, COMPLETE_PLAN_COMMISSION_CAP).toFixed(2));
  }
  return Number(price.toFixed(2));
}

export function calculateAffiliateCommission(opts: {
  paidPrice: number;
  commissionPercentage: number;
  planKey?: string;
  planName?: string;
}): {
  baseAmount: number;
  commissionValue: number;
  isCappedToVipBase: boolean;
} {
  const price = Math.max(0, Number(opts.paidPrice || 0));
  const pct = Math.max(0, Number(opts.commissionPercentage || 0));
  const baseAmount = getCommissionBaseAmount({
    paidPrice: price,
    planKey: opts.planKey,
    planName: opts.planName
  });
  const isCappedToVipBase =
    isCompletePackagePlan({ planKey: opts.planKey, planName: opts.planName, price }) &&
    price > COMPLETE_PLAN_COMMISSION_CAP + 0.01;
  const commissionValue = pct > 0 ? Number(((baseAmount * pct) / 100).toFixed(2)) : 0;

  return {
    baseAmount,
    commissionValue,
    isCappedToVipBase
  };
}
