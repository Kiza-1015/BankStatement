import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/money";
import type { InstallmentLiabilitySummary } from "@/lib/analysis/installments";

export function InstallmentBreakdownTable({ summary, currency }: { summary: InstallmentLiabilitySummary; currency: string }) {
  if (summary.rows.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          No installment plans were found on this statement.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Installment Breakdown</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Merchant / Institution</TableHead>
              <TableHead className="text-right">Monthly Payment</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead className="text-right">Remaining</TableHead>
              <TableHead className="text-right">Remaining Liability</TableHead>
              <TableHead className="text-right">Expected Completion</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary.rows.map(({ plan, progressPercent, remainingLiability }) => (
              <TableRow key={plan.id}>
                <TableCell>
                  <div className="font-medium">{plan.merchant}</div>
                  {plan.description ? <div className="text-xs text-muted-foreground">{plan.description}</div> : null}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatCurrency(plan.monthlyPayment, currency)}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress value={progressPercent} className="h-2 w-24" />
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      {plan.installmentsPaid}/{plan.totalPeriodMonths}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{plan.installmentsRemaining}</TableCell>
                <TableCell className="text-right tabular-nums font-medium">
                  {formatCurrency(remainingLiability, currency)}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground">
                  {plan.expectedCompletionDate
                    ? new Date(plan.expectedCompletionDate).toLocaleDateString("en-LK", { year: "numeric", month: "short" })
                    : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
