import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listVerifiedStatementsWithInstallments } from "@/lib/data/statements";
import { dedupeActiveInstallments } from "@/lib/analysis/dedupe-installments";
import { buildRecommendations, RECOMMENDATIONS_DISCLAIMER } from "@/lib/analysis/recommendations";
import { formatCurrency } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Info, Lightbulb } from "lucide-react";

export default async function PaymentPlannerPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const statements = await listVerifiedStatementsWithInstallments(data.user.id);
  const currency = statements[0]?.currency ?? "LKR";
  const active = dedupeActiveInstallments(statements);
  const recommendations = buildRecommendations(active, currency, formatCurrency);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Payment Planner</h1>
        <p className="text-muted-foreground">Observations and suggestions based on your active installment plans.</p>
      </div>

      <Alert>
        <Info className="size-4" />
        <AlertDescription>{RECOMMENDATIONS_DISCLAIMER}</AlertDescription>
      </Alert>

      {recommendations.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">
          Upload and verify a statement with installment plans to get payment planning suggestions.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {recommendations.map((rec, i) => (
            <Card key={i}>
              <CardHeader className="flex-row items-start gap-2 space-y-0">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <div>
                  <CardTitle className="text-base">{rec.title}</CardTitle>
                  <Badge variant={rec.kind === "fact" ? "outline" : "secondary"} className="mt-1">
                    {rec.kind === "fact" ? "From your data" : "Suggestion"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{rec.detail}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
