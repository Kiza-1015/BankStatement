"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency } from "@/lib/money";
import { LOAN_TYPE_OPTIONS, LOAN_TYPE_LABELS } from "@/lib/constants";
import type { LoanType } from "@/generated/prisma";

export interface LoanRow {
  id: string;
  bankName: string;
  loanType: LoanType;
  originalAmount: string;
  remainingAmount: string;
  monthlyInstallment: string;
  interestRate: string | null;
  endDate: string | null; // ISO, computed server-side
}

export interface DepositRow {
  id: string;
  bankName: string;
  amount: string;
  interestRate: string;
  renewDate: string; // ISO
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function AddLoanDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bankName, setBankName] = useState("");
  const [loanType, setLoanType] = useState<LoanType>("OTHER");
  const [originalAmount, setOriginalAmount] = useState("");
  const [remainingAmount, setRemainingAmount] = useState("");
  const [monthlyInstallment, setMonthlyInstallment] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [startDate, setStartDate] = useState(todayIso());

  async function handleSave() {
    if (!bankName || !originalAmount || !remainingAmount || !monthlyInstallment) {
      toast.error("Bank name, original amount, remaining amount and monthly installment are required.");
      return;
    }
    setSaving(true);
    const res = await fetch("/api/loans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bankName,
        loanType,
        originalAmount,
        remainingAmount,
        monthlyInstallment,
        interestRate: interestRate || null,
        startDate: startDate || null,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast.error("Could not save this loan.");
      return;
    }
    toast.success("Loan added.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <Plus className="size-4" /> Add loan
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a bank loan</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Bank name</Label>
            <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Loan type</Label>
            <Select value={loanType} onValueChange={(v) => v && setLoanType(v as LoanType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LOAN_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Start date</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Original amount</Label>
            <Input inputMode="decimal" value={originalAmount} onChange={(e) => setOriginalAmount(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Remaining amount</Label>
            <Input inputMode="decimal" value={remainingAmount} onChange={(e) => setRemainingAmount(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Monthly installment</Label>
            <Input inputMode="decimal" value={monthlyInstallment} onChange={(e) => setMonthlyInstallment(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Interest rate (% annual, optional)</Label>
            <Input inputMode="decimal" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Add loan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddDepositDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bankName, setBankName] = useState("");
  const [amount, setAmount] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [startDate, setStartDate] = useState(todayIso());
  const [renewDate, setRenewDate] = useState("");

  async function handleSave() {
    if (!bankName || !amount || !interestRate || !renewDate) {
      toast.error("Bank name, amount, interest rate and renew date are required.");
      return;
    }
    setSaving(true);
    const res = await fetch("/api/deposits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bankName, amount, interestRate, startDate: startDate || null, renewDate }),
    });
    setSaving(false);
    if (!res.ok) {
      toast.error("Could not save this fixed deposit.");
      return;
    }
    toast.success("Fixed deposit added.");
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <Plus className="size-4" /> Add fixed deposit
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a fixed deposit</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Bank name</Label>
            <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Amount</Label>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Interest rate (% annual)</Label>
            <Input inputMode="decimal" value={interestRate} onChange={(e) => setInterestRate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Start date</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Renew / maturity date</Label>
            <Input type="date" value={renewDate} onChange={(e) => setRenewDate(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Add fixed deposit"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeleteButton({ kind, id }: { kind: "loans" | "deposits"; id: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const res = await fetch(`/api/${kind}/${id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) {
      toast.error("Could not delete.");
      return;
    }
    router.refresh();
  }

  return (
    <Button variant="ghost" size="icon" onClick={handleDelete} disabled={deleting} title="Delete">
      <Trash2 className="size-4" />
    </Button>
  );
}

export function LoansAndDepositsClient({ loans, deposits, currency }: { loans: LoanRow[]; deposits: DepositRow[]; currency: string }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Bank Loans</CardTitle>
            <CardDescription>Amount, remaining balance, monthly installment and projected end date.</CardDescription>
          </div>
          <AddLoanDialog />
        </CardHeader>
        <CardContent>
          {loans.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">No loans added yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bank</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead className="text-right">Monthly</TableHead>
                  <TableHead className="text-right">Interest</TableHead>
                  <TableHead className="text-right">Projected End</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {loans.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">{l.bankName}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{LOAN_TYPE_LABELS[l.loanType]}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(l.remainingAmount, currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(l.monthlyInstallment, currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{l.interestRate ? `${l.interestRate}%` : "—"}</TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">
                      {l.endDate ? new Date(l.endDate).toLocaleDateString("en-LK", { year: "numeric", month: "short" }) : "—"}
                    </TableCell>
                    <TableCell>
                      <DeleteButton kind="loans" id={l.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Fixed Deposits</CardTitle>
            <CardDescription>Amount, interest rate and renewal date.</CardDescription>
          </div>
          <AddDepositDialog />
        </CardHeader>
        <CardContent>
          {deposits.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">No fixed deposits added yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bank</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Interest</TableHead>
                  <TableHead className="text-right">Renews</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {deposits.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.bankName}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(d.amount, currency)}</TableCell>
                    <TableCell className="text-right tabular-nums">{d.interestRate}%</TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">
                      {new Date(d.renewDate).toLocaleDateString("en-LK", { year: "numeric", month: "short", day: "numeric" })}
                    </TableCell>
                    <TableCell>
                      <DeleteButton kind="deposits" id={d.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
