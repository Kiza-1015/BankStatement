import Decimal from "decimal.js";

export type Money = Decimal.Value | null | undefined;

export function toDecimal(value: Money): Decimal | null {
  if (value === null || value === undefined || value === "") return null;
  try {
    const d = new Decimal(value);
    return d.isFinite() ? d : null;
  } catch {
    return null;
  }
}

/** Formats an amount as currency. Returns "—" for missing values — never fabricates a figure. */
export function formatCurrency(value: Money, currency = "LKR"): string {
  const d = toDecimal(value);
  if (d === null) return "—";

  const formatted = new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(d.toNumber());

  if (currency === "LKR") return `Rs. ${formatted}`;

  const symbols: Record<string, string> = { USD: "$", GBP: "£", EUR: "€", AUD: "A$" };
  return `${symbols[currency] ?? currency + " "}${formatted}`;
}

export function sumDecimals(values: Money[]): Decimal {
  return values.reduce<Decimal>((acc, v) => {
    const d = toDecimal(v);
    return d ? acc.plus(d) : acc;
  }, new Decimal(0));
}
