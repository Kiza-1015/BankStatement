"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { formatCurrency } from "@/lib/money";
import { buildForecast, type ForecastInput, type SimulatedPurchase } from "@/lib/analysis/forecast";

export function ForecastView({ currency, plans }: { currency: string; plans: ForecastInput[] }) {
  const [simulate, setSimulate] = useState(false);
  const [label, setLabel] = useState("New purchase");
  const [monthlyPayment, setMonthlyPayment] = useState("0");
  const [remainingMonths, setRemainingMonths] = useState(12);

  const forecast = useMemo(() => {
    const simulated: SimulatedPurchase | null = simulate ? { label, monthlyPayment, remainingMonths } : null;
    return buildForecast(plans, 12, simulated);
  }, [plans, simulate, label, monthlyPayment, remainingMonths]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Simulate a new installment purchase</CardTitle>
          <CardDescription>See how adding a new plan would affect your monthly commitment over the next year.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-2">
            <Switch checked={simulate} onCheckedChange={setSimulate} id="simulate" />
            <Label htmlFor="simulate">Enable simulation</Label>
          </div>
          <div className="space-y-1.5">
            <Label>Label</Label>
            <Input className="w-40" value={label} onChange={(e) => setLabel(e.target.value)} disabled={!simulate} />
          </div>
          <div className="space-y-1.5">
            <Label>Monthly payment</Label>
            <Input className="w-32" inputMode="decimal" value={monthlyPayment} onChange={(e) => setMonthlyPayment(e.target.value)} disabled={!simulate} />
          </div>
          <div className="space-y-1.5">
            <Label>Months</Label>
            <Input
              className="w-24"
              type="number"
              min={1}
              value={remainingMonths}
              onChange={(e) => setRemainingMonths(Number(e.target.value) || 1)}
              disabled={!simulate}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Projected Monthly Commitment</CardTitle>
          <CardDescription>Assumes each active plan keeps its current monthly payment until it finishes.</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={forecast.map((f) => ({ label: f.label, commitment: f.commitment.toNumber() }))}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis fontSize={12} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
              <Tooltip formatter={(value) => formatCurrency(Number(value), currency)} />
              <Bar dataKey="commitment" fill="var(--chart-1)" radius={4} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Month-by-month forecast</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Expected Installment Payment</TableHead>
                <TableHead>Plans ending</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {forecast.map((f) => (
                <TableRow key={f.monthIndex}>
                  <TableCell>{f.label}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCurrency(f.commitment, currency)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{f.endingPlans.join(", ") || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
