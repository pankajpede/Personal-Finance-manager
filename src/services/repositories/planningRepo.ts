import { getLocalDatabase, runInLocalTransaction } from '../sqlite/database';
import { generateUuid } from '../../utils/uuid';
import type {
  AppNotification,
  Bill,
  BillFrequency,
  Budget,
  FrequencyType,
  Investment,
  InvestmentType,
  Loan,
  LoanPayment,
  LoanType,
  RecurringTransaction,
  SavingsGoal,
  TransactionType,
} from '../../types/domain';
import type { Paise } from '../../utils/money';
import { boolFromSqlite, deleteAndEnqueue, writeAndEnqueue } from './baseRepo';
import { createTransaction } from './transactionsRepo';

// ----------------------------------------------------------------------------
// Budgets
// ----------------------------------------------------------------------------
export async function listBudgets(userId: string): Promise<Budget[]> {
  const db = await getLocalDatabase();
  const rows = await db.getAllAsync<
    Omit<Budget, 'alert_75_sent' | 'alert_90_sent' | 'alert_100_sent'> & {
      alert_75_sent: number;
      alert_90_sent: number;
      alert_100_sent: number;
    }
  >(
    `SELECT * FROM budgets WHERE user_id = ? AND deleted_at IS NULL
     ORDER BY period_start DESC, category_id IS NOT NULL ASC`,
    [userId],
  );

  return rows.map((row) => ({
    ...row,
    alert_75_sent: boolFromSqlite(row.alert_75_sent),
    alert_90_sent: boolFromSqlite(row.alert_90_sent),
    alert_100_sent: boolFromSqlite(row.alert_100_sent),
  }));
}

export async function saveBudget(
  userId: string,
  input: {
    id?: string;
    category_id: string | null;
    period_type: 'monthly' | 'yearly' | 'custom';
    period_start: string;
    period_end: string;
    amount_limit_paise: Paise;
  },
): Promise<Budget> {
  const id = input.id ?? generateUuid();
  const now = new Date().toISOString();
  const limit = Math.trunc(input.amount_limit_paise);

  await runInLocalTransaction(async (txn) => {
    const existing = input.id
      ? await txn.getFirstAsync<{ server_updated_at: string | null; created_at: string }>(
          'SELECT server_updated_at, created_at FROM budgets WHERE id = ? AND user_id = ?',
          [id, userId],
        )
      : null;

    const createdAt = existing?.created_at ?? now;

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'budgets',
      entityId: id,
      operation: existing ? 'update' : 'create',
      baseServerUpdatedAt: existing?.server_updated_at,
      sqliteRow: {
        id,
        user_id: userId,
        category_id: input.category_id,
        period_type: input.period_type,
        period_start: input.period_start,
        period_end: input.period_end,
        amount_limit: limit,
        alert_75_sent: 0,
        alert_90_sent: 0,
        alert_100_sent: 0,
        created_at: createdAt,
        updated_at: now,
        deleted_at: null,
        sync_status: 'pending',
      },
      remotePayload: {
        id,
        user_id: userId,
        category_id: input.category_id,
        period_type: input.period_type,
        period_start: input.period_start,
        period_end: input.period_end,
        amount_limit: limit,
        alert_75_sent: false,
        alert_90_sent: false,
        alert_100_sent: false,
        created_at: createdAt,
        updated_at: now,
      },
    });
  });

  return {
    id,
    user_id: userId,
    category_id: input.category_id,
    period_type: input.period_type,
    period_start: input.period_start,
    period_end: input.period_end,
    amount_limit: limit,
    alert_75_sent: false,
    alert_90_sent: false,
    alert_100_sent: false,
    created_at: now,
    updated_at: now,
  };
}

export async function deleteBudget(userId: string, budgetId: string): Promise<void> {
  await runInLocalTransaction(async (txn) => {
    await deleteAndEnqueue(txn, { userId, entityType: 'budgets', entityId: budgetId });
  });
}

// ----------------------------------------------------------------------------
// Bills & Recurring Payments
// ----------------------------------------------------------------------------
function advanceDateByFrequency(dateStr: string, freq: BillFrequency | FrequencyType): string {
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00.000Z`);
  if (freq === 'daily') d.setUTCDate(d.getUTCDate() + 1);
  else if (freq === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
  else if (freq === 'monthly') d.setUTCMonth(d.getUTCMonth() + 1);
  else if (freq === 'quarterly') d.setUTCMonth(d.getUTCMonth() + 3);
  else if (freq === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

export async function listBills(userId: string): Promise<Bill[]> {
  const db = await getLocalDatabase();
  return db.getAllAsync<Bill>(
    'SELECT * FROM bills WHERE user_id = ? AND deleted_at IS NULL ORDER BY status ASC, due_date ASC',
    [userId],
  );
}

export async function createBill(
  userId: string,
  input: {
    title: string;
    biller_name?: string;
    amount_paise: Paise;
    due_date: string;
    frequency: BillFrequency;
    account_id?: string | null;
    category_id?: string | null;
    reminder_days_before?: number;
    notes?: string;
  },
): Promise<Bill> {
  const id = generateUuid();
  const now = new Date().toISOString();
  const amount = Math.trunc(input.amount_paise);

  const bill: Bill = {
    id,
    user_id: userId,
    account_id: input.account_id ?? null,
    category_id: input.category_id ?? null,
    recurring_transaction_id: null,
    title: input.title.trim(),
    biller_name: input.biller_name?.trim() || null,
    amount,
    due_date: input.due_date.slice(0, 10),
    frequency: input.frequency,
    status: 'unpaid',
    reminder_days_before: input.reminder_days_before ?? 3,
    paid_at: null,
    paid_transaction_id: null,
    notes: input.notes?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'bills',
      entityId: id,
      operation: 'create',
      sqliteRow: { ...bill, deleted_at: null, server_updated_at: null, sync_status: 'pending' },
      remotePayload: { ...bill },
    });
  });

  return bill;
}

export async function markBillPaid(
  userId: string,
  billId: string,
  accountId: string | null,
): Promise<void> {
  const db = await getLocalDatabase();
  const bill = await db.getFirstAsync<Bill & { server_updated_at: string | null }>(
    'SELECT * FROM bills WHERE id = ? AND user_id = ?',
    [billId, userId],
  );
  if (!bill || bill.status === 'paid') return;

  const payAccountId = accountId ?? bill.account_id;
  let txId: string | null = null;
  if (payAccountId) {
    const createdTx = await createTransaction(userId, {
      type: 'expense',
      amount_paise: bill.amount,
      account_id: payAccountId,
      category_id: bill.category_id,
      merchant: bill.biller_name ?? bill.title,
      description: `Bill payment: ${bill.title}`,
      transaction_date: new Date().toISOString(),
      source: 'recurring',
    });
    txId = createdTx.id;
  }

  const now = new Date().toISOString();
  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'bills',
      entityId: bill.id,
      operation: 'update',
      baseServerUpdatedAt: bill.server_updated_at,
      sqliteRow: {
        id: bill.id,
        user_id: userId,
        status: 'paid',
        paid_at: now,
        paid_transaction_id: txId,
        updated_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: bill.id,
        user_id: userId,
        account_id: bill.account_id,
        category_id: bill.category_id,
        title: bill.title,
        biller_name: bill.biller_name,
        amount: bill.amount,
        due_date: bill.due_date,
        frequency: bill.frequency,
        status: 'paid',
        reminder_days_before: bill.reminder_days_before,
        paid_at: now,
        paid_transaction_id: txId,
        notes: bill.notes,
        updated_at: now,
      },
    });
  });

  if (bill.frequency !== 'once') {
    await createBill(userId, {
      title: bill.title,
      biller_name: bill.biller_name ?? undefined,
      amount_paise: bill.amount,
      due_date: advanceDateByFrequency(bill.due_date, bill.frequency),
      frequency: bill.frequency,
      account_id: bill.account_id,
      category_id: bill.category_id,
      reminder_days_before: bill.reminder_days_before,
      notes: bill.notes ?? undefined,
    });
  }
}

export async function deleteBill(userId: string, billId: string): Promise<void> {
  await runInLocalTransaction(async (txn) => {
    await deleteAndEnqueue(txn, { userId, entityType: 'bills', entityId: billId });
  });
}

export async function listRecurringTransactions(userId: string): Promise<RecurringTransaction[]> {
  const db = await getLocalDatabase();
  const rows = await db.getAllAsync<
    Omit<RecurringTransaction, 'auto_create' | 'is_active'> & {
      auto_create: number;
      is_active: number;
    }
  >(
    'SELECT * FROM recurring_transactions WHERE user_id = ? AND deleted_at IS NULL ORDER BY next_run_date ASC',
    [userId],
  );
  return rows.map((r) => ({
    ...r,
    auto_create: boolFromSqlite(r.auto_create),
    is_active: boolFromSqlite(r.is_active),
  }));
}

export async function createRecurringTransaction(
  userId: string,
  input: {
    title: string;
    type: TransactionType;
    amount_paise: Paise;
    account_id: string;
    to_account_id?: string | null;
    category_id?: string | null;
    frequency: FrequencyType;
    start_date: string;
    auto_create?: boolean;
    notes?: string;
  },
): Promise<RecurringTransaction> {
  const id = generateUuid();
  const now = new Date().toISOString();
  const amount = Math.trunc(input.amount_paise);
  const startDate = input.start_date.slice(0, 10);

  const rec: RecurringTransaction = {
    id,
    user_id: userId,
    account_id: input.account_id,
    to_account_id: input.type === 'transfer' ? (input.to_account_id ?? null) : null,
    category_id: input.category_id ?? null,
    title: input.title.trim(),
    type: input.type,
    amount,
    frequency: input.frequency,
    start_date: startDate,
    next_run_date: startDate,
    end_date: null,
    auto_create: input.auto_create ?? false,
    is_active: true,
    last_run_at: null,
    notes: input.notes?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'recurring_transactions',
      entityId: id,
      operation: 'create',
      sqliteRow: {
        ...rec,
        auto_create: rec.auto_create ? 1 : 0,
        is_active: 1,
        deleted_at: null,
        server_updated_at: null,
        sync_status: 'pending',
      },
      remotePayload: { ...rec },
    });
  });

  return rec;
}

export async function runRecurringNow(userId: string, recurringId: string): Promise<void> {
  const db = await getLocalDatabase();
  const row = await db.getFirstAsync<
    Omit<RecurringTransaction, 'auto_create' | 'is_active'> & {
      auto_create: number;
      is_active: number;
      server_updated_at: string | null;
    }
  >('SELECT * FROM recurring_transactions WHERE id = ? AND user_id = ?', [recurringId, userId]);
  if (!row) return;

  await createTransaction(userId, {
    type: row.type,
    amount_paise: row.amount,
    account_id: row.account_id,
    to_account_id: row.to_account_id,
    category_id: row.category_id,
    description: row.title,
    transaction_date: new Date().toISOString(),
    source: 'recurring',
  });

  const now = new Date().toISOString();
  const nextRun = advanceDateByFrequency(row.next_run_date, row.frequency);
  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'recurring_transactions',
      entityId: row.id,
      operation: 'update',
      baseServerUpdatedAt: row.server_updated_at,
      sqliteRow: {
        id: row.id,
        user_id: userId,
        next_run_date: nextRun,
        last_run_at: now,
        updated_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: row.id,
        user_id: userId,
        account_id: row.account_id,
        to_account_id: row.to_account_id,
        category_id: row.category_id,
        title: row.title,
        type: row.type,
        amount: row.amount,
        frequency: row.frequency,
        start_date: row.start_date,
        next_run_date: nextRun,
        end_date: row.end_date,
        auto_create: boolFromSqlite(row.auto_create),
        is_active: boolFromSqlite(row.is_active),
        last_run_at: now,
        notes: row.notes,
        updated_at: now,
      },
    });
  });
}

// ----------------------------------------------------------------------------
// Savings Goals
// ----------------------------------------------------------------------------
export async function listSavingsGoals(userId: string): Promise<SavingsGoal[]> {
  const db = await getLocalDatabase();
  return db.getAllAsync<SavingsGoal>(
    'SELECT * FROM savings_goals WHERE user_id = ? AND deleted_at IS NULL ORDER BY status ASC, created_at DESC',
    [userId],
  );
}

export async function createSavingsGoal(
  userId: string,
  input: {
    name: string;
    category?: string;
    target_amount_paise: Paise;
    current_amount_paise?: Paise;
    target_date?: string | null;
    account_id?: string | null;
    notes?: string;
  },
): Promise<SavingsGoal> {
  const id = generateUuid();
  const now = new Date().toISOString();
  const target = Math.trunc(input.target_amount_paise);
  const current = Math.trunc(input.current_amount_paise ?? 0);

  const goal: SavingsGoal = {
    id,
    user_id: userId,
    account_id: input.account_id ?? null,
    name: input.name.trim(),
    category: input.category?.trim() || null,
    target_amount: target,
    current_amount: current,
    target_date: input.target_date ? input.target_date.slice(0, 10) : null,
    status: current >= target ? 'completed' : 'active',
    icon: 'target',
    color: '#0A66C2',
    notes: input.notes?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'savings_goals',
      entityId: id,
      operation: 'create',
      sqliteRow: { ...goal, deleted_at: null, server_updated_at: null, sync_status: 'pending' },
      remotePayload: { ...goal },
    });
  });

  return goal;
}

export async function contributeToSavingsGoal(
  userId: string,
  goalId: string,
  deltaPaise: Paise,
): Promise<void> {
  const now = new Date().toISOString();
  await runInLocalTransaction(async (txn) => {
    const goal = await txn.getFirstAsync<SavingsGoal & { server_updated_at: string | null }>(
      'SELECT * FROM savings_goals WHERE id = ? AND user_id = ?',
      [goalId, userId],
    );
    if (!goal) throw new Error('Goal not found');

    const nextAmount = Math.max(0, goal.current_amount + Math.trunc(deltaPaise));
    const nextStatus = nextAmount >= goal.target_amount ? 'completed' : 'active';

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'savings_goals',
      entityId: goal.id,
      operation: 'update',
      baseServerUpdatedAt: goal.server_updated_at,
      sqliteRow: {
        id: goal.id,
        user_id: userId,
        current_amount: nextAmount,
        status: nextStatus,
        updated_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: goal.id,
        user_id: userId,
        account_id: goal.account_id,
        name: goal.name,
        category: goal.category,
        target_amount: goal.target_amount,
        current_amount: nextAmount,
        target_date: goal.target_date,
        status: nextStatus,
        icon: goal.icon,
        color: goal.color,
        notes: goal.notes,
        updated_at: now,
      },
    });
  });
}

export async function deleteSavingsGoal(userId: string, goalId: string): Promise<void> {
  await runInLocalTransaction(async (txn) => {
    await deleteAndEnqueue(txn, { userId, entityType: 'savings_goals', entityId: goalId });
  });
}

// ----------------------------------------------------------------------------
// Loans & Liabilities
// ----------------------------------------------------------------------------
export async function listLoans(userId: string): Promise<Loan[]> {
  const db = await getLocalDatabase();
  return db.getAllAsync<Loan>(
    'SELECT * FROM loans WHERE user_id = ? AND deleted_at IS NULL ORDER BY status ASC, created_at DESC',
    [userId],
  );
}

export async function listLoanPayments(userId: string, loanId: string): Promise<LoanPayment[]> {
  const db = await getLocalDatabase();
  return db.getAllAsync<LoanPayment>(
    'SELECT * FROM loan_payments WHERE user_id = ? AND loan_id = ? AND deleted_at IS NULL ORDER BY payment_date DESC',
    [userId, loanId],
  );
}

export async function createLoan(
  userId: string,
  input: {
    name: string;
    lender_name?: string;
    loan_type: LoanType;
    principal_amount_paise: Paise;
    outstanding_principal_paise: Paise;
    emi_amount_paise?: Paise;
    interest_rate_bps?: number;
    next_emi_date?: string | null;
    account_id?: string | null;
    notes?: string;
  },
): Promise<Loan> {
  const id = generateUuid();
  const now = new Date().toISOString();
  const outstanding = Math.trunc(input.outstanding_principal_paise);

  const loan: Loan = {
    id,
    user_id: userId,
    account_id: input.account_id ?? null,
    name: input.name.trim(),
    lender_name: input.lender_name?.trim() || null,
    loan_type: input.loan_type,
    principal_amount: Math.trunc(input.principal_amount_paise),
    outstanding_principal: outstanding,
    emi_amount: Math.trunc(input.emi_amount_paise ?? 0),
    interest_rate_bps: Math.trunc(input.interest_rate_bps ?? 0),
    next_emi_date: input.next_emi_date ? input.next_emi_date.slice(0, 10) : null,
    start_date: null,
    end_date: null,
    status: outstanding === 0 ? 'closed' : 'active',
    notes: input.notes?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'loans',
      entityId: id,
      operation: 'create',
      sqliteRow: { ...loan, deleted_at: null, server_updated_at: null, sync_status: 'pending' },
      remotePayload: { ...loan },
    });
  });

  return loan;
}

export async function recordLoanPayment(
  userId: string,
  input: {
    loan_id: string;
    amount_paise: Paise;
    principal_component_paise?: Paise;
    interest_component_paise?: Paise;
    account_id?: string | null;
    payment_date?: string;
    notes?: string;
  },
): Promise<void> {
  const db = await getLocalDatabase();
  const loan = await db.getFirstAsync<Loan & { server_updated_at: string | null }>(
    'SELECT * FROM loans WHERE id = ? AND user_id = ?',
    [input.loan_id, userId],
  );
  if (!loan) throw new Error('Loan not found');

  const amount = Math.trunc(input.amount_paise);
  const principalPart = Math.trunc(input.principal_component_paise ?? amount);
  const interestPart = Math.trunc(input.interest_component_paise ?? Math.max(0, amount - principalPart));
  const payDate = (input.payment_date ?? new Date().toISOString()).slice(0, 10);

  const payAccountId = input.account_id ?? loan.account_id;
  let txId: string | null = null;
  if (payAccountId) {
    const tx = await createTransaction(userId, {
      type: 'expense',
      amount_paise: amount,
      account_id: payAccountId,
      merchant: loan.lender_name ?? loan.name,
      description: `Loan EMI / Payment: ${loan.name}`,
      transaction_date: new Date().toISOString(),
      source: 'manual',
    });
    txId = tx.id;
  }

  const now = new Date().toISOString();
  const paymentId = generateUuid();
  const nextOutstanding = Math.max(0, loan.outstanding_principal - principalPart);
  const nextStatus = nextOutstanding === 0 ? 'closed' : 'active';
  const nextEmiDate = loan.next_emi_date
    ? advanceDateByFrequency(loan.next_emi_date, 'monthly')
    : null;

  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'loan_payments',
      entityId: paymentId,
      operation: 'create',
      sqliteRow: {
        id: paymentId,
        user_id: userId,
        loan_id: loan.id,
        account_id: payAccountId,
        transaction_id: txId,
        amount,
        principal_component: principalPart,
        interest_component: interestPart,
        payment_date: payDate,
        notes: input.notes?.trim() || null,
        created_at: now,
        deleted_at: null,
        server_updated_at: null,
        sync_status: 'pending',
      },
      remotePayload: {
        id: paymentId,
        user_id: userId,
        loan_id: loan.id,
        account_id: payAccountId,
        transaction_id: txId,
        amount,
        principal_component: principalPart,
        interest_component: interestPart,
        payment_date: payDate,
        notes: input.notes?.trim() || null,
        created_at: now,
      },
    });

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'loans',
      entityId: loan.id,
      operation: 'update',
      baseServerUpdatedAt: loan.server_updated_at,
      sqliteRow: {
        id: loan.id,
        user_id: userId,
        outstanding_principal: nextOutstanding,
        next_emi_date: nextEmiDate,
        status: nextStatus,
        updated_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: loan.id,
        user_id: userId,
        account_id: loan.account_id,
        name: loan.name,
        lender_name: loan.lender_name,
        loan_type: loan.loan_type,
        principal_amount: loan.principal_amount,
        outstanding_principal: nextOutstanding,
        emi_amount: loan.emi_amount,
        interest_rate_bps: loan.interest_rate_bps,
        next_emi_date: nextEmiDate,
        status: nextStatus,
        notes: loan.notes,
        updated_at: now,
      },
    });
  });
}

export async function deleteLoan(userId: string, loanId: string): Promise<void> {
  await runInLocalTransaction(async (txn) => {
    await deleteAndEnqueue(txn, { userId, entityType: 'loans', entityId: loanId });
  });
}

// ----------------------------------------------------------------------------
// Investments
// ----------------------------------------------------------------------------
export async function listInvestments(userId: string): Promise<Investment[]> {
  const db = await getLocalDatabase();
  return db.getAllAsync<Investment>(
    'SELECT * FROM investments WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC',
    [userId],
  );
}

export async function saveInvestment(
  userId: string,
  input: {
    id?: string;
    name: string;
    type: InvestmentType;
    institution?: string;
    invested_amount_paise: Paise;
    current_value_paise: Paise;
    purchase_date?: string | null;
    maturity_date?: string | null;
    notes?: string;
  },
): Promise<Investment> {
  const id = input.id ?? generateUuid();
  const now = new Date().toISOString();

  const inv: Investment = {
    id,
    user_id: userId,
    account_id: null,
    name: input.name.trim(),
    type: input.type,
    institution: input.institution?.trim() || null,
    invested_amount: Math.trunc(input.invested_amount_paise),
    current_value: Math.trunc(input.current_value_paise),
    units_micro: null,
    purchase_date: input.purchase_date ? input.purchase_date.slice(0, 10) : null,
    maturity_date: input.maturity_date ? input.maturity_date.slice(0, 10) : null,
    notes: input.notes?.trim() || null,
    created_at: now,
    updated_at: now,
  };

  await runInLocalTransaction(async (txn) => {
    const existing = input.id
      ? await txn.getFirstAsync<{ server_updated_at: string | null; created_at: string }>(
          'SELECT server_updated_at, created_at FROM investments WHERE id = ? AND user_id = ?',
          [id, userId],
        )
      : null;

    if (existing) {
      inv.created_at = existing.created_at;
    }

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'investments',
      entityId: id,
      operation: existing ? 'update' : 'create',
      baseServerUpdatedAt: existing?.server_updated_at,
      sqliteRow: { ...inv, deleted_at: null, sync_status: 'pending' },
      remotePayload: { ...inv },
    });
  });

  return inv;
}

export async function deleteInvestment(userId: string, investmentId: string): Promise<void> {
  await runInLocalTransaction(async (txn) => {
    await deleteAndEnqueue(txn, { userId, entityType: 'investments', entityId: investmentId });
  });
}

// ----------------------------------------------------------------------------
// Notifications & Profile Settings
// ----------------------------------------------------------------------------
export async function listNotifications(userId: string): Promise<AppNotification[]> {
  const db = await getLocalDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    user_id: string;
    type: AppNotification['type'];
    title: string;
    body: string;
    data_json: string;
    is_read: number;
    read_at: string | null;
    created_at: string;
  }>('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [userId]);

  return rows.map((row) => ({
    id: row.id,
    user_id: row.user_id,
    type: row.type,
    title: row.title,
    body: row.body,
    data: JSON.parse(row.data_json || '{}') as Record<string, unknown>,
    is_read: boolFromSqlite(row.is_read),
    read_at: row.read_at,
    created_at: row.created_at,
  }));
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const now = new Date().toISOString();
  await runInLocalTransaction(async (txn) => {
    const existing = await txn.getFirstAsync<{
      id: string;
      type: string;
      title: string;
      body: string;
      data_json: string;
      created_at: string;
    }>('SELECT * FROM notifications WHERE id = ? AND user_id = ?', [notificationId, userId]);
    if (!existing) return;

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'notifications',
      entityId: notificationId,
      operation: 'update',
      sqliteRow: {
        id: notificationId,
        user_id: userId,
        is_read: 1,
        read_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: notificationId,
        user_id: userId,
        type: existing.type,
        title: existing.title,
        body: existing.body,
        data: JSON.parse(existing.data_json || '{}'),
        is_read: true,
        read_at: now,
        created_at: existing.created_at,
      },
    });
  });
}

export async function updateProfileSettings(
  userId: string,
  updates: {
    full_name?: string;
    currency?: string;
    date_format?: string;
    theme_preference?: 'light' | 'dark' | 'system';
    notifications_enabled?: boolean;
    sms_detection_enabled?: boolean;
  },
): Promise<void> {
  const now = new Date().toISOString();
  await runInLocalTransaction(async (txn) => {
    const existing = await txn.getFirstAsync<Record<string, unknown>>(
      'SELECT * FROM profiles WHERE id = ?',
      [userId],
    );

    const nextFullName = updates.full_name ?? (existing?.full_name as string | null) ?? null;
    const nextCurrency = updates.currency ?? (existing?.currency as string) ?? 'INR';
    const nextDateFormat = updates.date_format ?? (existing?.date_format as string) ?? 'DD/MM/YYYY';
    const nextTheme = updates.theme_preference ?? (existing?.theme_preference as string) ?? 'system';
    const nextNotif =
      updates.notifications_enabled !== undefined
        ? updates.notifications_enabled
        : boolFromSqlite(existing?.notifications_enabled ?? 1);
    const nextSms =
      updates.sms_detection_enabled !== undefined
        ? updates.sms_detection_enabled
        : boolFromSqlite(existing?.sms_detection_enabled ?? 0);

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'profiles',
      entityId: userId,
      operation: 'update',
      baseServerUpdatedAt: (existing?.server_updated_at as string | null) ?? null,
      sqliteRow: {
        id: userId,
        full_name: nextFullName,
        currency: nextCurrency,
        date_format: nextDateFormat,
        theme_preference: nextTheme,
        notifications_enabled: nextNotif ? 1 : 0,
        sms_detection_enabled: nextSms ? 1 : 0,
        created_at: (existing?.created_at as string) ?? now,
        updated_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: userId,
        full_name: nextFullName,
        currency: nextCurrency,
        date_format: nextDateFormat,
        theme_preference: nextTheme,
        notifications_enabled: nextNotif,
        sms_detection_enabled: nextSms,
        updated_at: now,
      },
    });
  });
}
