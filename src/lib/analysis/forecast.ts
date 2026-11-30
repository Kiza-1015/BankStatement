import Decimal from "decimal.js";

export interface ForecastInput {
  merchant: string;
  monthlyPayment: Decimal.Value;
  installmentsRemaining: number;
}

export interface ForecastMonth {
  monthIndex: number; // 0 = next calendar month
  label: string; // e.g. "Jan 2027"
  commitment: Decimal;
  endingPlans: string[]; // merchant names finishing this month
}

export interface SimulatedPurchase {
  label: string;
  monthlyPayment: string;
  remainingMonths: number;
}

/**
 * Function 6 — projects monthly installment commitment forward, assuming
 * each active plan keeps paying its current monthly amount until its
 * remaining count reaches zero. An optional simulated purchase is layered
 * on top so users can see its effect before committing to it.
 */
export function buildForecast(plans: ForecastInput[], months: number, simulated?: SimulatedPurchase | null): ForecastMonth[] {
  const now = new Date();
  const result: ForecastMonth[] = [];

  for (let m = 0; m < months; m++) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + m + 1, 1));
    let commitment = new Decimal(0);
    const endingPlans: string[] = [];

    for (const plan of plans) {
      if (m < plan.installmentsRemaining) {
        commitment = commitment.plus(plan.monthlyPayment);
        if (m === plan.installmentsRemaining - 1) endingPlans.push(plan.merchant);
      }
    }

    if (simulated && m < simulated.remainingMonths) {
      commitment = commitment.plus(new Decimal(simulated.monthlyPayment || 0));
      if (m === simulated.remainingMonths - 1) endingPlans.push(simulated.label);
    }

    result.push({
      monthIndex: m,
      label: date.toLocaleDateString("en-LK", { month: "short", year: "numeric" }),
      commitment,
      endingPlans,
    });
  }

  return result;
}
