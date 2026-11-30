"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/money";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import type { TransactionRow } from "./types";

type SortKey = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";

export function TransactionHistoryTable({ rows: initialRows }: { rows: TransactionRow[] }) {
  const [rows, setRows] = useState(initialRows);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [directionFilter, setDirectionFilter] = useState<string>("ALL");
  const [sort, setSort] = useState<SortKey>("date-desc");

  async function handleCategoryChange(id: string, category: TransactionRow["category"]) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, category } : r)));
    const res = await fetch(`/api/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category }),
    });
    if (!res.ok) toast.error("Could not update category.");
  }

  const filtered = useMemo(() => {
    let result = rows;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter((r) => r.description.toLowerCase().includes(q) || r.merchant?.toLowerCase().includes(q));
    }
    if (categoryFilter !== "ALL") result = result.filter((r) => r.category === categoryFilter);
    if (directionFilter !== "ALL") result = result.filter((r) => r.direction === directionFilter);

    result = [...result].sort((a, b) => {
      if (sort === "date-desc") return (b.transactionDate ?? "").localeCompare(a.transactionDate ?? "");
      if (sort === "date-asc") return (a.transactionDate ?? "").localeCompare(b.transactionDate ?? "");
      if (sort === "amount-desc") return Number(b.amount) - Number(a.amount);
      return Number(a.amount) - Number(b.amount);
    });

    return result;
  }, [rows, search, categoryFilter, directionFilter, sort]);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 py-4">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input placeholder="Search description or merchant…" className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={categoryFilter} onValueChange={(v) => v && setCategoryFilter(v)}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All categories</SelectItem>
              {CATEGORY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={directionFilter} onValueChange={(v) => v && setDirectionFilter(v)}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Debit & credit</SelectItem>
              <SelectItem value="DEBIT">Debit only</SelectItem>
              <SelectItem value="CREDIT">Credit only</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date-desc">Newest first</SelectItem>
              <SelectItem value="date-asc">Oldest first</SelectItem>
              <SelectItem value="amount-desc">Amount: high to low</SelectItem>
              <SelectItem value="amount-asc">Amount: low to high</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Bank</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Category</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    No transactions match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap text-sm">
                      {t.transactionDate ? new Date(t.transactionDate).toLocaleDateString("en-LK") : "—"}
                    </TableCell>
                    <TableCell className="max-w-72 truncate">{t.description}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{t.bankName ?? "—"}</TableCell>
                    <TableCell
                      className={`text-right tabular-nums font-medium ${
                        t.direction === "CREDIT" ? "text-emerald-600 dark:text-emerald-400" : ""
                      }`}
                    >
                      {t.direction === "CREDIT" ? "+" : ""}
                      {formatCurrency(t.amount, t.currency)}
                    </TableCell>
                    <TableCell>
                      <Select value={t.category} onValueChange={(v) => handleCategoryChange(t.id, v as TransactionRow["category"])}>
                        <SelectTrigger className="h-8 w-44 text-xs">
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
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        Showing {filtered.length} of {rows.length} transactions.
      </p>
    </div>
  );
}
