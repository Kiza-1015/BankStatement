import type { TransactionCategory } from "@/generated/prisma";

export const DEFAULT_CURRENCY = "LKR";

export const SUPPORTED_CURRENCIES = ["LKR", "USD", "GBP", "EUR", "AUD"] as const;

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  SHOPPING: "Shopping",
  FOOD_AND_RESTAURANTS: "Food & Restaurants",
  FUEL_AND_TRANSPORT: "Fuel & Transport",
  EDUCATION: "Education",
  HEALTHCARE: "Healthcare",
  ENTERTAINMENT: "Entertainment",
  UTILITIES: "Utilities",
  INSTALLMENTS: "Installments",
  BANK_FEES: "Bank Fees",
  PAYMENTS_AND_REFUNDS: "Payments & Refunds",
  OTHER: "Other",
};

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
  value: value as TransactionCategory,
  label,
}));

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/upload", label: "Upload Statements", icon: "Upload" },
  { href: "/statements", label: "My Statements", icon: "FileStack" },
  { href: "/installments", label: "Installment Tracker", icon: "CalendarClock" },
  { href: "/transactions", label: "Transaction History", icon: "List" },
  { href: "/spending", label: "Spending Analysis", icon: "PieChart" },
  { href: "/forecast", label: "Payment Forecast", icon: "TrendingUp" },
  { href: "/compare", label: "Statement Comparison", icon: "GitCompare" },
  { href: "/planner", label: "Payment Planner", icon: "Wallet" },
  { href: "/settings", label: "Settings", icon: "Settings" },
] as const;
