import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAccountSummary,
  computeBudgetProgress,
  computeCategoryBreakdown,
  computeInvestmentSummary,
  computeNetWorth,
  computePeriodTotals,
  findDuplicateTransaction,
  getBalanceDeltas,
} from '../financeMath';

const baseAccount = {
  id: '11111111-1111-1111-1111-111111111111',
  user_id: 'u1',
  name: 'HDFC Savings',
  nickname: null,
  type: 'savings' as const,
  bank_name: 'HDFC Bank',
  last_four: '1234',
  opening_balance: 5000000,
  current_balance: 5000000,
  currency: 'INR',
  status: 'active' as const,
  color: '#0A66C2',
  icon: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
};

const cashAccount = {
  ...baseAccount,
  id: '22222222-2222-2222-2222-222222222222',
  name: 'Cash',
  type: 'cash' as const,
  current_balance: 500000,
};

const creditCard = {
  ...baseAccount,
  id: '33333333-3333-3333-3333-333333333333',
  name: 'HDFC Millennia',
  type: 'credit_card' as const,
  current_balance: -250000,
};

const makeTx = (overrides: Partial<import('../../types/domain').Transaction>) => ({
  id: 'tx-1',
  user_id: 'u1',
  account_id: baseAccount.id,
  to_account_id: null,
  category_id: 'cat-food',
  subcategory_id: null,
  type: 'expense' as const,
  amount: 250000,
  merchant: 'ABC Store',
  payment_method: 'upi' as const,
  transaction_date: '2026-12-10T10:00:00.000Z',
  description: null,
  notes: null,
  attachment_path: null,
  source: 'manual' as const,
  reference_id: 'UTR123',
  deleted_at: null,
  created_at: '2026-12-10T10:00:00.000Z',
  updated_at: '2026-12-10T10:00:00.000Z',
  ...overrides,
});

test('computePeriodTotals excludes transfers from income and expenses', () => {
  const txs = [
    makeTx({ id: '1', type: 'income', amount: 10000000 }),
    makeTx({ id: '2', type: 'expense', amount: 2500000 }),
    makeTx({ id: '3', type: 'transfer', amount: 1500000, to_account_id: cashAccount.id }),
    makeTx({ id: '4', type: 'expense', amount: 500000, deleted_at: '2026-12-11T00:00:00.000Z' }),
  ];

  const totals = computePeriodTotals(txs);
  assert.equal(totals.income, 10000000);
  assert.equal(totals.expense, 2500000);
  assert.equal(totals.transfers, 1500000);
  assert.equal(totals.netSavings, 7500000);
  assert.equal(totals.savingsPercentage, 75);
});

test('getBalanceDeltas balances transfers atomically across accounts', () => {
  assert.deepEqual(getBalanceDeltas('income', 1000, 'a1', null), [{ accountId: 'a1', delta: 1000 }]);
  assert.deepEqual(getBalanceDeltas('expense', 1000, 'a1', null), [{ accountId: 'a1', delta: -1000 }]);
  assert.deepEqual(getBalanceDeltas('transfer', 1000, 'a1', 'a2'), [
    { accountId: 'a1', delta: -1000 },
    { accountId: 'a2', delta: 1000 },
  ]);
});

test('computeAccountSummary separates available cash and credit card dues', () => {
  const summary = computeAccountSummary([baseAccount, cashAccount, creditCard]);
  assert.equal(summary.totalAvailableBalance, 5500000);
  assert.equal(summary.totalCreditOutstanding, 250000);
  assert.equal(summary.activeCount, 3);
});

test('computeBudgetProgress calculates 62.5% utilization accurately', () => {
  const budget = {
    id: 'b1',
    user_id: 'u1',
    category_id: null,
    period_type: 'monthly' as const,
    period_start: '2026-12-01',
    period_end: '2026-12-31',
    amount_limit: 4000000,
    alert_75_sent: false,
    alert_90_sent: false,
    alert_100_sent: false,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  };
  const currentExp = [makeTx({ amount: 2500000 })];
  const prevExp = [makeTx({ amount: 2000000, transaction_date: '2026-11-15T00:00:00.000Z' })];

  const [progress] = computeBudgetProgress([budget], currentExp, prevExp, []);
  assert.equal(progress.spent, 2500000);
  assert.equal(progress.remaining, 1500000);
  assert.equal(progress.utilizationPct, 62.5);
  assert.equal(progress.previousSpent, 2000000);
  assert.equal(progress.alertLevel, 'ok');
});

test('findDuplicateTransaction detects matching reference ID or same-day amount', () => {
  const existing = [makeTx({ id: 'tx-existing', reference_id: 'UTR999', amount: 250000 })];

  assert.ok(
    findDuplicateTransaction(
      {
        account_id: baseAccount.id,
        type: 'expense',
        amount: 999999,
        transaction_date: '2026-12-20T00:00:00.000Z',
        reference_id: 'utr999',
      },
      existing,
    ),
  );

  assert.ok(
    findDuplicateTransaction(
      {
        account_id: baseAccount.id,
        type: 'expense',
        amount: 250000,
        transaction_date: '2026-12-10T18:00:00.000Z',
      },
      existing,
    ),
  );

  assert.equal(
    findDuplicateTransaction(
      {
        account_id: baseAccount.id,
        type: 'expense',
        amount: 250000,
        transaction_date: '2026-12-15T18:00:00.000Z',
      },
      existing,
    ),
    null,
  );
});

test('computeCategoryBreakdown, computeInvestmentSummary, and computeNetWorth work cleanly', () => {
  const cats = [
    {
      id: 'cat-food',
      user_id: 'u1',
      parent_id: null,
      name: 'Food & Dining',
      type: 'expense' as const,
      icon: 'utensils',
      color: '#ef4444',
      is_default: true,
      is_archived: false,
      sort_order: 1,
      created_at: '',
      updated_at: '',
    },
  ];
  const breakdown = computeCategoryBreakdown([makeTx({ amount: 50000 })], cats, 'expense');
  assert.equal(breakdown[0]?.name, 'Food & Dining');
  assert.equal(breakdown[0]?.percentage, 100);

  const invSummary = computeInvestmentSummary([
    {
      id: 'inv1',
      user_id: 'u1',
      account_id: null,
      name: 'Index Fund',
      type: 'mutual_fund',
      institution: null,
      invested_amount: 1000000,
      current_value: 1200000,
      units_micro: null,
      purchase_date: null,
      maturity_date: null,
      notes: null,
      created_at: '',
      updated_at: '',
    },
  ]);
  assert.equal(invSummary.totalGain, 200000);
  assert.equal(invSummary.returnPct, 20);

  const nw = computeNetWorth([baseAccount, creditCard], [
    {
      id: 'inv1',
      user_id: 'u1',
      account_id: null,
      name: 'Index Fund',
      type: 'mutual_fund',
      institution: null,
      invested_amount: 1000000,
      current_value: 1200000,
      units_micro: null,
      purchase_date: null,
      maturity_date: null,
      notes: null,
      created_at: '',
      updated_at: '',
    },
  ], []);
  assert.equal(nw.assets, 6200000);
  assert.equal(nw.liabilities, 250000);
  assert.equal(nw.netWorth, 5950000);
});
