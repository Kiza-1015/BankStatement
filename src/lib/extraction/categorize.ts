import type { TransactionCategory } from "@/generated/prisma";

const KEYWORDS: Array<{ category: TransactionCategory; patterns: RegExp[] }> = [
  {
    category: "BANK_FEES",
    patterns: [/\b(fee|charge|interest|late payment|annual fee|service charge|penalty)\b/i],
  },
  {
    category: "PAYMENTS_AND_REFUNDS",
    patterns: [/\b(payment received|thank you|refund|reversal|credit adjustment|online payment|settlement)\b/i],
  },
  {
    category: "FUEL_AND_TRANSPORT",
    patterns: [/\b(fuel|petrol|diesel|filling station|ioc|lanka ?filling|uber|pickme|taxi|railway|airline|airways)\b/i],
  },
  {
    category: "FOOD_AND_RESTAURANTS",
    patterns: [/\b(restaurant|cafe|coffee|bakery|food|pizza|kfc|mcdonald|burger|hotel|dine|bar\b)\b/i],
  },
  {
    category: "HEALTHCARE",
    patterns: [/\b(pharmacy|hospital|clinic|medical|healthcare|lab(oratory)?|dental)\b/i],
  },
  {
    category: "EDUCATION",
    patterns: [/\b(school|college|university|institute|campus|tuition|course|iit\b)\b/i],
  },
  {
    category: "ENTERTAINMENT",
    patterns: [/\b(cinema|movie|netflix|spotify|prime video|disney|gaming|theatre|theater|club)\b/i],
  },
  {
    category: "UTILITIES",
    patterns: [/\b(electricity|ceb\b|water board|utility|telecom|mobitel|dialog|sltmobitel|broadband|internet bill)\b/i],
  },
  {
    category: "SHOPPING",
    patterns: [/\b(super|mart|store|shop|mall|textile|fashion|electronics|departmental)\b/i],
  },
];

export function categorizeTransaction(description: string, isInstallment: boolean, direction: "DEBIT" | "CREDIT"): TransactionCategory {
  if (isInstallment) return "INSTALLMENTS";

  for (const { category, patterns } of KEYWORDS) {
    if (patterns.some((p) => p.test(description))) return category;
  }

  if (direction === "CREDIT") return "PAYMENTS_AND_REFUNDS";

  return "OTHER";
}
