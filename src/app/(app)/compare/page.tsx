import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listStatements } from "@/lib/data/statements";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function CompareStatementsPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const statements = await listStatements(data.user.id);
  const verifiedCount = statements.filter((s) => s.status === "VERIFIED").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Statement Comparison</h1>
        <p className="text-muted-foreground">Compare spending, installments and balances month-to-month.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Coming in a later phase <Badge variant="outline">Planned</Badge>
          </CardTitle>
          <CardDescription>
            This page will let you pick two or more verified statements and see the differences in spending,
            installment commitments, outstanding balance and categories — in both amounts and percentages — while
            making sure overlapping transactions aren&apos;t double-counted.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          You currently have {verifiedCount} verified statement{verifiedCount === 1 ? "" : "s"}
          {verifiedCount < 2 ? " — verify at least two to enable a comparison." : ", ready whenever this view ships."}
        </CardContent>
      </Card>
    </div>
  );
}
