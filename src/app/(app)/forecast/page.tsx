import { getCurrentUser } from "@/lib/auth/current-user";
import { listVerifiedStatementsWithInstallments } from "@/lib/data/statements";
import { dedupeActiveInstallments } from "@/lib/analysis/dedupe-installments";
import type { ForecastInput } from "@/lib/analysis/forecast";
import { ForecastView } from "./forecast-view";

export default async function ForecastPage() {
  const { id: userId } = await getCurrentUser();

  const statements = await listVerifiedStatementsWithInstallments(userId);
  const currency = statements[0]?.currency ?? "LKR";
  const active = dedupeActiveInstallments(statements);

  const plans: ForecastInput[] = active.map((a) => ({
    merchant: a.plan.merchant,
    monthlyPayment: a.plan.monthlyPayment.toString(),
    installmentsRemaining: a.plan.installmentsRemaining,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Payment Forecast</h1>
        <p className="text-muted-foreground">How your installment commitments are expected to change over the next 12 months.</p>
      </div>
      {plans.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">No active installment plans to forecast yet.</p>
      ) : (
        <ForecastView currency={currency} plans={plans} />
      )}
    </div>
  );
}
