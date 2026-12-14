import type {
  Account,
  Budget,
  BudgetProgress,
  Category,
  DateRangeFilter,
  DateRangePreset,
  Investment,
  Loan,
  Transaction,
} from '../types/domain';
import { calculatePercentage, type Paise } from './money';

/** Builds ISO date bounds for dashboard & reports date presets. */
export function getDateRangeBounds(
  preset: DateRangePreset,
  now = new Date(),
  customStart?: Date,
  customEnd?: Date,
): DateRangeFilter {
  const year = now.getFullYear();
  const month = now.getMonth();

  if (preset === 'this_month') {
    const start = new Date(year, month, 1, 0, 0, 0, 0);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return {
      preset,
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      label: 'This Month',
    };
  }

  if (preset === 'last_month') {
    const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const end = new Date(year, month, 0, 23, 59, 59, 999);
    return {
      preset,
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      label: 'Last Month',
    };
  }

  if (preset === 'last_3_months') {
    const start = new Date(year, month - 2, 1, 0, 0, 0, 0);
    const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
    return {
      preset,
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      label: 'Last 3 Months',
    };
  }

  if (preset === 'this_year') {
    const start = new Date(year, 0, 1, 0, 0, 0, 0);
    const end = new Date(year, 11, 31, 23, 59, 59, 999);
    return {
      preset,
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      label: 'This Year',
    };
  }

  const start = customStart ? new Date(customStart) : new Date(year, month, 1, 0, 0, 0, 0);
  start.setHours(0, 0, 0, 0);
  const end = customEnd ? new Date(customEnd) : new Date(now);
  end.setHours(23, 59, 59, 999);

  return {
    preset: 'custom',
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    label: 'Custom Range',
  };
}

/**
 * Computes total available balance across active non-credit-card accounts,
 * plus total credit card outstanding separately.
 */
export function computeAccountSummary(accounts: readonly Account[]): {
  totalAvailableBalance: Paise;
  totalCreditOutstanding: Paise;
  activeCount: number;
} {
  let totalAvailableBalance = 0;
  let totalCreditOutstanding = 0;
  let activeCount = 0;

  for (const acc of accounts) {
    if (acc.status !== 'active') continue;
    activeCount += 1;
    if (acc.type === 'credit_card') {
      if (acc.current_balance < 0) {
        totalCreditOutstanding += Math.abs(acc.current_balance);
      } else {
        totalAvailableBalance += acc.current_balance;
      }
    } else {
      totalAvailableBalance += acc.current_balance;
    }
  }

  return { totalAvailableBalance, totalCreditOutstanding, activeCount };
}

/**
 * Computes income, expenses, net savings, and savings percentage.
 * Transfers between owned accounts are explicitly excluded from income and expenses.
 */
export function computePeriodTotals(transactions: readonly Transaction[]): {
  income: Paise;
  expense: Paise;
  transfers: Paise;
  netSavings: Paise;
  savingsPercentage: number;
} {
  let income = 0;
  let expense = 0;
  let transfers = 0;

  for (const tx of transactions) {
    if (tx.deleted_at) continue;
    if (tx.type === 'income') {
      income += tx.amount;
    } else if (tx.type === 'expense') {
      expense += tx.amount;
    } else if (tx.type === 'transfer') {
      transfers += tx.amount;
    }
  }

  const netSavings = income - expense;
  const savingsPercentage = income > 0 && netSavings > 0 ? calculatePercentage(netSavings, income) : 0;

  return { income, expense, transfers, netSavings, savingsPercentage };
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  name: string;
  color: string;
  icon: string;
  amount: Paise;
  percentage: number;
  count: number;
}

/** Groups expenses or income by top-level category, sorted highest first. */
export function computeCategoryBreakdown(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  type: 'expense' | 'income' = 'expense',
): CategoryBreakdownItem[] {
  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  const totals = new Map<string, { amount: Paise; count: number; category: Category | null }>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.deleted_at || tx.type !== type) continue;
    grandTotal += tx.amount;

    const key = tx.category_id ?? '__uncategorized__';
    const cat = tx.category_id ? categoryMap.get(tx.category_id) ?? null : null;
    const prev = totals.get(key) ?? { amount: 0, count: 0, category: cat };
    prev.amount += tx.amount;
    prev.count += 1;
    totals.set(key, prev);
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [key, entry] of totals.entries()) {
    items.push({
      categoryId: key === '__uncategorized__' ? null : key,
      name: entry.category?.name ?? 'Uncategorized',
      color: entry.category?.color ?? '#64748B',
      icon: entry.category?.icon ?? 'tag',
      amount: entry.amount,
      percentage: calculatePercentage(entry.amount, grandTotal),
      count: entry.count,
    });
  }

  items.sort((a, b) => b.amount - a.amount);
  return items;
}

/** Calculates spent, remaining, utilization %, alert level, and prior-month comparison for budgets. */
export function computeBudgetProgress(
  budgets: readonly Budget[],
  currentPeriodExpenses: readonly Transaction[],
  previousPeriodExpenses: readonly Transaction[],
  categories: readonly Category[],
): BudgetProgress[] {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const sumForPeriod = (txs: readonly Transaction[], startDate: string, endDate: string, categoryId: string | null): Paise => {
    const startMs = Date.parse(`${startDate}T00:00:00.000Z`);
    const endMs = Date.parse(`${endDate}T23:59:59.999Z`);
    let total = 0;

    for (const tx of txs) {
      if (tx.deleted_at || tx.type !== 'expense') continue;
      if (categoryId && tx.category_id !== categoryId) continue;
      const txMs = Date.parse(tx.transaction_date);
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && (txMs < startMs || txMs > endMs)) {
        continue;
      }
      total += tx.amount;
    }
    return total;
  };

  return budgets.map((budget) => {
    const category = budget.category_id ? categoryMap.get(budget.category_id) : undefined;
    const spent = sumForPeriod(
      currentPeriodExpenses,
      budget.period_start,
      budget.period_end,
      budget.category_id,
    );

    let previousSpent = 0;
    for (const tx of previousPeriodExpenses) {
      if (tx.deleted_at || tx.type !== 'expense') continue;
      if (budget.category_id && tx.category_id !== budget.category_id) continue;
      previousSpent += tx.amount;
    }

    const remaining = budget.amount_limit - spent;
    const utilizationPct = calculatePercentage(spent, budget.amount_limit);

    let alertLevel: BudgetProgress['alertLevel'] = 'ok';
    if (utilizationPct >= 100) alertLevel = '100';
    else if (utilizationPct >= 90) alertLevel = '90';
    else if (utilizationPct >= 75) alertLevel = '75';

    return {
      ...budget,
      categoryName: category?.name ?? 'Overall Monthly Budget',
      categoryColor: category?.color ?? '#0A66C2',
      spent,
      remaining,
      utilizationPct,
      previousSpent,
      alertLevel,
    };
  });
}

/** Summarizes total invested, valuation, gain/loss, and return percentage. */
export function computeInvestmentSummary(investments: readonly Investment[]): {
  totalInvested: Paise;
  totalCurrentValue: Paise;
  totalGain: Paise;
  returnPct: number;
} {
  let totalInvested = 0;
  let totalCurrentValue = 0;

  for (const inv of investments) {
    totalInvested += inv.invested_amount;
    totalCurrentValue += inv.current_value;
  }

  const totalGain = totalCurrentValue - totalInvested;
  const returnPct =
    totalInvested > 0
      ? Math.round((totalGain * 1000) / totalInvested) / 10
      : 0;

  return { totalInvested, totalCurrentValue, totalGain, returnPct };
}

/** Computes net worth from active accounts + investments minus active loans & credit card dues. */
export function computeNetWorth(
  accounts: readonly Account[],
  investments: readonly Investment[],
  loans: readonly Loan[],
): {
  assets: Paise;
  liabilities: Paise;
  netWorth: Paise;
} {
  const { totalAvailableBalance, totalCreditOutstanding } = computeAccountSummary(accounts);
  const { totalCurrentValue } = computeInvestmentSummary(investments);

  let activeLoanDebt = 0;
  for (const loan of loans) {
    if (loan.status === 'active') {
      activeLoanDebt += loan.outstanding_principal;
    }
  }

  const assets = totalAvailableBalance + totalCurrentValue;
  const liabilities = activeLoanDebt + totalCreditOutstanding;
  return {
    assets,
    liabilities,
    netWorth: assets - liabilities,
  };
}

/**
 * Checks if a candidate transaction looks like a duplicate of an existing transaction
 * (matching reference_id OR same account, type, amount within 24 hours).
 */
export function findDuplicateTransaction(
  candidate: {
    id?: string;
    account_id: string;
    type: Transaction['type'];
    amount: Paise;
    transaction_date: string;
    reference_id?: string | null;
  },
  existing: readonly Transaction[],
): Transaction | null {
  const candidateMs = Date.parse(candidate.transaction_date);
  const normalizedRef = candidate.reference_id?.trim().toLowerCase() || null;

  for (const tx of existing) {
    if (tx.deleted_at || (candidate.id && tx.id === candidate.id)) continue;

    if (normalizedRef && tx.reference_id?.trim().toLowerCase() === normalizedRef) {
      return tx;
    }

    if (
      tx.account_id === candidate.account_id &&
      tx.type === candidate.type &&
      tx.amount === candidate.amount
    ) {
      const txMs = Date.parse(tx.transaction_date);
      if (Number.isFinite(candidateMs) && Number.isFinite(txMs)) {
        const diffHours = Math.abs(candidateMs - txMs) / (1000 * 60 * 60);
        if (diffHours <= 24) {
          return tx;
        }
      }
    }
  }

  return null;
}

/** Computes the local account balance delta caused by a transaction. */
export function getBalanceDeltas(
  type: Transaction['type'],
  amount: Paise,
  accountId: string,
  toAccountId: string | null,
): Array<{ accountId: string; delta: Paise }> {
  if (type === 'income') {
    return [{ accountId, delta: amount }];
  }
  if (type === 'expense') {
    return [{ accountId, delta: -amount }];
  }
  if (type === 'transfer' && toAccountId) {
    return [
      { accountId, delta: -amount },
      { accountId: toAccountId, delta: amount },
    ];
  }
  return [];
}
