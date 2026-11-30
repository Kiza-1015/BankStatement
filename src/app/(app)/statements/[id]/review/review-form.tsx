"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, Loader2, Plus, Trash2, Undo2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import type { EditableInstallment, EditableSummary, EditableTransaction } from "./types";

const SUMMARY_FIELDS: Array<{ key: keyof EditableSummary; label: string; type: "text" | "date" | "amount" }> = [
  { key: "bankNameRaw", label: "Bank name", type: "text" },
  { key: "statementDate", label: "Statement date", type: "date" },
  { key: "statementPeriodStart", label: "Period start", type: "date" },
  { key: "statementPeriodEnd", label: "Period end", type: "date" },
  { key: "openingBalance", label: "Opening balance", type: "amount" },
  { key: "closingBalance", label: "Closing balance", type: "amount" },
  { key: "totalDebits", label: "Total debits", type: "amount" },
  { key: "totalCredits", label: "Total credits", type: "amount" },
  { key: "paymentsReceived", label: "Payments received", type: "amount" },
  { key: "minimumPaymentDue", label: "Minimum payment due", type: "amount" },
  { key: "totalAmountPayable", label: "Total amount payable", type: "amount" },
  { key: "availableCreditLimit", label: "Available credit limit", type: "amount" },
];

function emptyTransaction(): EditableTransaction {
  return {
    id: `new-${crypto.randomUUID()}`,
    deleted: false,
    transactionDate: null,
    description: "",
    merchant: null,
    amount: "0.00",
    direction: "DEBIT",
    category: "OTHER",
    isLowConfidence: false,
  };
}

function emptyInstallment(): EditableInstallment {
  return {
    id: `new-${crypto.randomUUID()}`,
    deleted: false,
    merchant: "",
    description: null,
    totalPeriodMonths: 0,
    installmentsPaid: 0,
    installmentsRemaining: 0,
    monthlyPayment: "0.00",
    startDate: null,
    expectedCompletionDate: null,
  };
}

export function ReviewForm({
  statementId,
  currency,
  initialSummary,
  initialTransactions,
  initialInstallments,
}: {
  statementId: string;
  currency: string;
  initialSummary: EditableSummary;
  initialTransactions: EditableTransaction[];
  initialInstallments: EditableInstallment[];
}) {
  const router = useRouter();
  const [summary, setSummary] = useState(initialSummary);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [installments, setInstallments] = useState(initialInstallments);
  const [saving, setSaving] = useState(false);

  const activeTransactionCount = useMemo(() => transactions.filter((t) => !t.deleted).length, [transactions]);
  const activeInstallmentCount = useMemo(() => installments.filter((p) => !p.deleted).length, [installments]);

  function updateTransaction(id: string, patch: Partial<EditableTransaction>) {
    setTransactions((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  function updateInstallment(id: string, patch: Partial<EditableInstallment>) {
    setInstallments((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch(`/api/statements/${statementId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary,
          transactions: transactions.filter((t) => t.id.startsWith("new-") ? !t.deleted : true),
          installments: installments.filter((p) => p.id.startsWith("new-") ? !p.deleted : true),
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        toast.error(json.error ?? "Could not save your changes.");
        return;
      }
      toast.success("Statement verified.");
      router.push(`/statements/${statementId}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Statement summary</CardTitle>
          <CardDescription>
            Figures the system found on the statement itself, in {currency}. Fix anything incorrect or missing.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SUMMARY_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <Label htmlFor={field.key}>{field.label}</Label>
              <Input
                id={field.key}
                type={field.type === "date" ? "date" : field.type === "amount" ? "text" : "text"}
                inputMode={field.type === "amount" ? "decimal" : undefined}
                placeholder={field.type === "amount" ? "—" : undefined}
                value={summary[field.key] ?? ""}
                onChange={(e) => setSummary((prev) => ({ ...prev, [field.key]: e.target.value || null }))}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Transactions ({activeTransactionCount})</CardTitle>
            <CardDescription>Correct dates, amounts, direction and category as needed.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => setTransactions((prev) => [...prev, emptyTransaction()])}>
            <Plus className="size-4" /> Add row
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((t) => (
                <TableRow key={t.id} className={t.deleted ? "opacity-40" : undefined}>
                  <TableCell>
                    {t.isLowConfidence && !t.deleted ? (
                      <Tooltip>
                        <TooltipTrigger>
                          <AlertCircle className="size-4 text-amber-500" />
                        </TooltipTrigger>
                        <TooltipContent>Low-confidence extraction — please check this row.</TooltipContent>
                      </Tooltip>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Input
                      type="date"
                      className="w-36"
                      disabled={t.deleted}
                      value={t.transactionDate ?? ""}
                      onChange={(e) => updateTransaction(t.id, { transactionDate: e.target.value || null })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="min-w-48"
                      disabled={t.deleted}
                      value={t.description}
                      onChange={(e) => updateTransaction(t.id, { description: e.target.value })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="w-28"
                      inputMode="decimal"
                      disabled={t.deleted}
                      value={t.amount}
                      onChange={(e) => updateTransaction(t.id, { amount: e.target.value })}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      value={t.direction}
                      disabled={t.deleted}
                      onValueChange={(v) => updateTransaction(t.id, { direction: v as "DEBIT" | "CREDIT" })}
                    >
                      <SelectTrigger className="w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DEBIT">Debit</SelectItem>
                        <SelectItem value="CREDIT">Credit</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={t.category}
                      disabled={t.deleted}
                      onValueChange={(v) => updateTransaction(t.id, { category: v as EditableTransaction["category"] })}
                    >
                      <SelectTrigger className="w-44">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORY_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => updateTransaction(t.id, { deleted: !t.deleted })}
                      title={t.deleted ? "Restore" : "Remove"}
                    >
                      {t.deleted ? <Undo2 className="size-4" /> : <Trash2 className="size-4" />}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Installment plans ({activeInstallmentCount})</CardTitle>
            <CardDescription>Paid/remaining counts and monthly payment per plan.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => setInstallments((prev) => [...prev, emptyInstallment()])}>
            <Plus className="size-4" /> Add plan
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Merchant</TableHead>
                <TableHead className="text-right">Monthly Payment</TableHead>
                <TableHead className="text-right">Total Months</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead className="text-right">Remaining</TableHead>
                <TableHead>Start date</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {installments.map((p) => (
                <TableRow key={p.id} className={p.deleted ? "opacity-40" : undefined}>
                  <TableCell>
                    <Input
                      className="min-w-40"
                      disabled={p.deleted}
                      value={p.merchant}
                      onChange={(e) => updateInstallment(p.id, { merchant: e.target.value })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="w-28 text-right"
                      inputMode="decimal"
                      disabled={p.deleted}
                      value={p.monthlyPayment}
                      onChange={(e) => updateInstallment(p.id, { monthlyPayment: e.target.value })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="w-20 text-right"
                      type="number"
                      min={0}
                      disabled={p.deleted}
                      value={p.totalPeriodMonths}
                      onChange={(e) => updateInstallment(p.id, { totalPeriodMonths: Number(e.target.value) || 0 })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="w-20 text-right"
                      type="number"
                      min={0}
                      disabled={p.deleted}
                      value={p.installmentsPaid}
                      onChange={(e) => updateInstallment(p.id, { installmentsPaid: Number(e.target.value) || 0 })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="w-20 text-right"
                      type="number"
                      min={0}
                      disabled={p.deleted}
                      value={p.installmentsRemaining}
                      onChange={(e) => updateInstallment(p.id, { installmentsRemaining: Number(e.target.value) || 0 })}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type="date"
                      className="w-36"
                      disabled={p.deleted}
                      value={p.startDate ?? ""}
                      onChange={(e) => updateInstallment(p.id, { startDate: e.target.value || null })}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => updateInstallment(p.id, { deleted: !p.deleted })}
                      title={p.deleted ? "Restore" : "Remove"}
                    >
                      {p.deleted ? <Undo2 className="size-4" /> : <Trash2 className="size-4" />}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={() => router.push("/statements")} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving} size="lg">
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Saving…
            </>
          ) : (
            "Save & finish"
          )}
        </Button>
      </div>
    </div>
  );
}
