"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function MarkInstallmentPaidButton({
  installmentId,
  merchant,
  defaultAmount,
}: {
  installmentId: string;
  merchant: string;
  defaultAmount: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paidDate, setPaidDate] = useState(today());
  const [amount, setAmount] = useState(defaultAmount);

  async function handleConfirm() {
    setSaving(true);
    const res = await fetch(`/api/installments/${installmentId}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paidDate, amount }),
    });
    setSaving(false);
    if (!res.ok) {
      toast.error("Could not record this payment.");
      return;
    }
    toast.success(`Marked ${merchant} as paid.`);
    setOpen(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <CheckCircle2 className="size-4" /> Mark as paid
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark {merchant} as paid</DialogTitle>
          <DialogDescription>
            Logs this payment and reduces the remaining installment count by one — useful between statement
            uploads, before next month&apos;s statement arrives.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="paid-date">Paid date</Label>
            <Input id="paid-date" type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="paid-amount">Amount</Label>
            <Input id="paid-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={saving}>
            {saving ? "Saving…" : "Confirm payment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
