import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listStatements } from "@/lib/data/statements";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DeleteStatementButton } from "@/components/statements/delete-statement-button";
import { formatCurrency } from "@/lib/money";
import { Upload } from "lucide-react";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  VERIFIED: "default",
  NEEDS_REVIEW: "secondary",
  PROCESSING: "outline",
  FAILED: "destructive",
  UPLOADED: "outline",
};

const STATUS_LABEL: Record<string, string> = {
  VERIFIED: "Verified",
  NEEDS_REVIEW: "Needs review",
  PROCESSING: "Processing",
  FAILED: "Failed",
  UPLOADED: "Uploaded",
};

export default async function StatementsPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const statements = await listStatements(data.user.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Statements</h1>
          <p className="text-muted-foreground">Every statement you&apos;ve uploaded, and its status.</p>
        </div>
        <Button nativeButton={false} render={<Link href="/upload" />}>
          <Upload className="size-4" /> Upload statement
        </Button>
      </div>

      {statements.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center text-muted-foreground">
            <p>No statements yet.</p>
            <Button nativeButton={false} render={<Link href="/upload" />}>Upload your first statement</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {statements.map((s) => (
            <Card key={s.id} className="transition-colors hover:bg-muted/40">
              <CardContent className="flex flex-wrap items-center gap-4 py-4">
                <Link
                  href={s.status === "NEEDS_REVIEW" ? `/statements/${s.id}/review` : `/statements/${s.id}`}
                  className="min-w-0 flex-1"
                >
                  <div className="flex items-center gap-2">
                    <p className="font-medium">
                      {s.bankNameRaw ?? s.account?.bankName ?? "Unknown bank"}
                    </p>
                    <Badge variant={STATUS_VARIANT[s.status]}>{STATUS_LABEL[s.status]}</Badge>
                    {s.duplicateOfStatementId ? <Badge variant="outline">Possible duplicate</Badge> : null}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {s.statementDate ? new Date(s.statementDate).toLocaleDateString("en-LK", { year: "numeric", month: "long" }) : "Date unknown"}
                    {" · "}
                    {s._count.transactions} transactions · {s._count.installmentPlans} installments
                  </p>
                </Link>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Closing balance</p>
                  <p className="font-semibold">{formatCurrency(s.closingBalance, s.currency)}</p>
                </div>
                <DeleteStatementButton statementId={s.id} iconOnly />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
