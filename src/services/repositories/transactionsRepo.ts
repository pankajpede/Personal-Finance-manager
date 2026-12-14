import type * as SQLite from 'expo-sqlite';
import { getLocalDatabase, runInLocalTransaction } from '../sqlite/database';
import { enqueueSyncMutation } from '../sqlite/outbox';
import { getBalanceDeltas } from '../../utils/financeMath';
import { calculatePercentage, formatINR, type Paise } from '../../utils/money';
import { generateUuid } from '../../utils/uuid';
import type {
  PaymentMethod,
  Transaction,
  TransactionFilters,
  TransactionSource,
  TransactionType,
} from '../../types/domain';
import { writeAndEnqueue } from './baseRepo';

export interface SaveTransactionInput {
  type: TransactionType;
  amount_paise: Paise;
  account_id: string;
  to_account_id?: string | null;
  category_id?: string | null;
  subcategory_id?: string | null;
  merchant?: string;
  payment_method?: PaymentMethod | null;
  transaction_date: string;
  description?: string;
  notes?: string;
  attachment_path?: string | null;
  source?: TransactionSource;
  reference_id?: string;
}

export async function listTransactions(
  userId: string,
  filters: TransactionFilters = {},
): Promise<Transaction[]> {
  const db = await getLocalDatabase();
  const clauses: string[] = ['user_id = ?', 'deleted_at IS NULL'];
  const params: Array<string | number> = [userId];

  if (filters.type && filters.type !== 'all') {
    clauses.push('type = ?');
    params.push(filters.type);
  }

  if (filters.accountId) {
    clauses.push('(account_id = ? OR to_account_id = ?)');
    params.push(filters.accountId, filters.accountId);
  }

  if (filters.categoryId) {
    clauses.push('(category_id = ? OR subcategory_id = ?)');
    params.push(filters.categoryId, filters.categoryId);
  }

  if (filters.startIso) {
    clauses.push('transaction_date >= ?');
    params.push(filters.startIso);
  }

  if (filters.endIso) {
    clauses.push('transaction_date <= ?');
    params.push(filters.endIso);
  }

  if (filters.search?.trim()) {
    const pattern = `%${filters.search.trim().toLowerCase()}%`;
    clauses.push(
      '(LOWER(COALESCE(merchant, \'\')) LIKE ? OR LOWER(COALESCE(description, \'\')) LIKE ? OR LOWER(COALESCE(notes, \'\')) LIKE ? OR LOWER(COALESCE(reference_id, \'\')) LIKE ?)',
    );
    params.push(pattern, pattern, pattern, pattern);
  }

  const orderMap: Record<NonNullable<TransactionFilters['sortBy']>, string> = {
    date_desc: 'transaction_date DESC, created_at DESC',
    date_asc: 'transaction_date ASC, created_at ASC',
    amount_desc: 'amount DESC, transaction_date DESC',
    amount_asc: 'amount ASC, transaction_date DESC',
  };
  const orderBy = orderMap[filters.sortBy ?? 'date_desc'];

  return db.getAllAsync<Transaction>(
    `SELECT * FROM transactions WHERE ${clauses.join(' AND ')} ORDER BY ${orderBy}`,
    params,
  );
}

async function applyBalanceDeltas(
  txn: SQLite.SQLiteDatabase,
  userId: string,
  deltas: Array<{ accountId: string; delta: Paise }>,
  now: string,
): Promise<void> {
  for (const { accountId, delta } of deltas) {
    if (delta === 0) continue;
    await txn.runAsync(
      `UPDATE accounts
       SET current_balance = current_balance + ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [delta, now, accountId, userId],
    );
  }
}

/** Checks active monthly budgets on expense creation and queues a notification at 75/90/100%. */
async function evaluateBudgetAlerts(
  txn: SQLite.SQLiteDatabase,
  userId: string,
  tx: Transaction,
  now: string,
): Promise<void> {
  if (tx.type !== 'expense') return;

  const txDateOnly = tx.transaction_date.slice(0, 10);
  const budgets = await txn.getAllAsync<{
    id: string;
    category_id: string | null;
    period_start: string;
    period_end: string;
    amount_limit: number;
    alert_75_sent: number;
    alert_90_sent: number;
    alert_100_sent: number;
  }>(
    `SELECT * FROM budgets
     WHERE user_id = ? AND deleted_at IS NULL
       AND period_start <= ? AND period_end >= ?
       AND (category_id IS NULL OR category_id = ?)`,
    [userId, txDateOnly, txDateOnly, tx.category_id ?? ''],
  );

  for (const budget of budgets) {
    const startIso = `${budget.period_start}T00:00:00.000Z`;
    const endIso = `${budget.period_end}T23:59:59.999Z`;
    const spentRow = budget.category_id
      ? await txn.getFirstAsync<{ total: number }>(
          `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
           WHERE user_id = ? AND deleted_at IS NULL AND type = 'expense'
             AND category_id = ? AND transaction_date >= ? AND transaction_date <= ?`,
          [userId, budget.category_id, startIso, endIso],
        )
      : await txn.getFirstAsync<{ total: number }>(
          `SELECT COALESCE(SUM(amount), 0) as total FROM transactions
           WHERE user_id = ? AND deleted_at IS NULL AND type = 'expense'
             AND transaction_date >= ? AND transaction_date <= ?`,
          [userId, startIso, endIso],
        );

    const spent = spentRow?.total ?? 0;
    const pct = calculatePercentage(spent, budget.amount_limit);

    let thresholdHit: 75 | 90 | 100 | null = null;
    if (pct >= 100 && !budget.alert_100_sent) thresholdHit = 100;
    else if (pct >= 90 && !budget.alert_90_sent) thresholdHit = 90;
    else if (pct >= 75 && !budget.alert_75_sent) thresholdHit = 75;

    if (!thresholdHit) continue;

    const notifId = generateUuid();
    const title =
      thresholdHit === 100
        ? 'Budget Limit Reached (100%)'
        : `Budget Alert (${thresholdHit}% Used)`;
    const body = `You have spent ${formatINR(spent)} of your ${formatINR(budget.amount_limit)} budget.`;

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'notifications',
      entityId: notifId,
      operation: 'create',
      sqliteRow: {
        id: notifId,
        user_id: userId,
        type: 'budget_alert',
        title,
        body,
        data_json: JSON.stringify({ budget_id: budget.id, threshold: thresholdHit }),
        is_read: 0,
        read_at: null,
        created_at: now,
        server_updated_at: null,
        sync_status: 'pending',
      },
      remotePayload: {
        id: notifId,
        user_id: userId,
        type: 'budget_alert',
        title,
        body,
        data: { budget_id: budget.id, threshold: thresholdHit },
        is_read: false,
        read_at: null,
        created_at: now,
      },
    });

    const flagCol =
      thresholdHit === 100
        ? 'alert_100_sent'
        : thresholdHit === 90
          ? 'alert_90_sent'
          : 'alert_75_sent';

    await txn.runAsync(`UPDATE budgets SET ${flagCol} = 1, updated_at = ? WHERE id = ?`, [
      now,
      budget.id,
    ]);
  }
}

export async function createTransaction(
  userId: string,
  input: SaveTransactionInput,
): Promise<Transaction> {
  const id = generateUuid();
  const now = new Date().toISOString();
  const amount = Math.trunc(input.amount_paise);

  const tx: Transaction = {
    id,
    user_id: userId,
    account_id: input.account_id,
    to_account_id: input.type === 'transfer' ? (input.to_account_id ?? null) : null,
    category_id: input.type === 'transfer' ? null : (input.category_id ?? null),
    subcategory_id: input.type === 'transfer' ? null : (input.subcategory_id ?? null),
    type: input.type,
    amount,
    merchant: input.merchant?.trim() || null,
    payment_method: input.payment_method ?? null,
    transaction_date: input.transaction_date || now,
    description: input.description?.trim() || null,
    notes: input.notes?.trim() || null,
    attachment_path: input.attachment_path ?? null,
    source: input.source ?? 'manual',
    reference_id: input.reference_id?.trim() || null,
    deleted_at: null,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await runInLocalTransaction(async (txn) => {
    await txn.runAsync(
      `INSERT INTO transactions (
        id, user_id, account_id, to_account_id, category_id, subcategory_id,
        type, amount, merchant, payment_method, transaction_date, description,
        notes, attachment_path, source, reference_id, deleted_at,
        created_at, updated_at, server_updated_at, sync_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL, 'pending')`,
      [
        tx.id,
        tx.user_id,
        tx.account_id,
        tx.to_account_id,
        tx.category_id,
        tx.subcategory_id,
        tx.type,
        tx.amount,
        tx.merchant,
        tx.payment_method,
        tx.transaction_date,
        tx.description,
        tx.notes,
        tx.attachment_path,
        tx.source,
        tx.reference_id,
        tx.created_at,
        tx.updated_at,
      ],
    );

    const deltas = getBalanceDeltas(tx.type, tx.amount, tx.account_id, tx.to_account_id);
    await applyBalanceDeltas(txn, userId, deltas, now);

    await enqueueSyncMutation(txn, {
      userId,
      entityType: 'transactions',
      entityId: tx.id,
      operation: 'create',
      payload: {
        id: tx.id,
        account_id: tx.account_id,
        to_account_id: tx.to_account_id,
        category_id: tx.category_id,
        subcategory_id: tx.subcategory_id,
        type: tx.type,
        amount: tx.amount,
        merchant: tx.merchant,
        payment_method: tx.payment_method,
        transaction_date: tx.transaction_date,
        description: tx.description,
        notes: tx.notes,
        attachment_path: tx.attachment_path,
        source: tx.source,
        reference_id: tx.reference_id,
      },
    });

    await evaluateBudgetAlerts(txn, userId, tx, now);
  });

  return tx;
}

export async function updateTransaction(
  userId: string,
  transactionId: string,
  input: SaveTransactionInput,
): Promise<Transaction> {
  const now = new Date().toISOString();
  const amount = Math.trunc(input.amount_paise);

  return runInLocalTransaction(async (txn) => {
    const oldTx = await txn.getFirstAsync<Transaction & { server_updated_at: string | null }>(
      'SELECT * FROM transactions WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
      [transactionId, userId],
    );
    if (!oldTx) {
      throw new Error('Transaction not found');
    }

    // Reverse old deltas first
    const reverseDeltas = getBalanceDeltas(
      oldTx.type,
      oldTx.amount,
      oldTx.account_id,
      oldTx.to_account_id,
    ).map((d) => ({ accountId: d.accountId, delta: -d.delta }));
    await applyBalanceDeltas(txn, userId, reverseDeltas, now);

    const nextToAccountId = input.type === 'transfer' ? (input.to_account_id ?? null) : null;
    const nextCategoryId = input.type === 'transfer' ? null : (input.category_id ?? null);
    const nextSubcategoryId = input.type === 'transfer' ? null : (input.subcategory_id ?? null);

    // Apply new deltas
    const newDeltas = getBalanceDeltas(input.type, amount, input.account_id, nextToAccountId);
    await applyBalanceDeltas(txn, userId, newDeltas, now);

    const updated: Transaction = {
      ...oldTx,
      account_id: input.account_id,
      to_account_id: nextToAccountId,
      category_id: nextCategoryId,
      subcategory_id: nextSubcategoryId,
      type: input.type,
      amount,
      merchant: input.merchant?.trim() || null,
      payment_method: input.payment_method ?? null,
      transaction_date: input.transaction_date || oldTx.transaction_date,
      description: input.description?.trim() || null,
      notes: input.notes?.trim() || null,
      attachment_path: input.attachment_path ?? oldTx.attachment_path,
      reference_id: input.reference_id?.trim() || null,
      updated_at: now,
      sync_status: 'pending',
    };

    await txn.runAsync(
      `UPDATE transactions
       SET account_id = ?, to_account_id = ?, category_id = ?, subcategory_id = ?,
           type = ?, amount = ?, merchant = ?, payment_method = ?, transaction_date = ?,
           description = ?, notes = ?, attachment_path = ?, reference_id = ?,
           updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      [
        updated.account_id,
        updated.to_account_id,
        updated.category_id,
        updated.subcategory_id,
        updated.type,
        updated.amount,
        updated.merchant,
        updated.payment_method,
        updated.transaction_date,
        updated.description,
        updated.notes,
        updated.attachment_path,
        updated.reference_id,
        updated.updated_at,
        transactionId,
        userId,
      ],
    );

    await enqueueSyncMutation(txn, {
      userId,
      entityType: 'transactions',
      entityId: transactionId,
      operation: 'update',
      payload: {
        id: updated.id,
        account_id: updated.account_id,
        to_account_id: updated.to_account_id,
        category_id: updated.category_id,
        subcategory_id: updated.subcategory_id,
        type: updated.type,
        amount: updated.amount,
        merchant: updated.merchant,
        payment_method: updated.payment_method,
        transaction_date: updated.transaction_date,
        description: updated.description,
        notes: updated.notes,
        attachment_path: updated.attachment_path,
        reference_id: updated.reference_id,
        base_server_updated_at: oldTx.server_updated_at,
      },
    });

    return updated;
  });
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  const now = new Date().toISOString();

  await runInLocalTransaction(async (txn) => {
    const oldTx = await txn.getFirstAsync<Transaction>(
      'SELECT * FROM transactions WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
      [transactionId, userId],
    );
    if (!oldTx) {
      return;
    }

    const reverseDeltas = getBalanceDeltas(
      oldTx.type,
      oldTx.amount,
      oldTx.account_id,
      oldTx.to_account_id,
    ).map((d) => ({ accountId: d.accountId, delta: -d.delta }));
    await applyBalanceDeltas(txn, userId, reverseDeltas, now);

    await txn.runAsync(
      `UPDATE transactions
       SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND user_id = ?`,
      [now, now, transactionId, userId],
    );

    await enqueueSyncMutation(txn, {
      userId,
      entityType: 'transactions',
      entityId: transactionId,
      operation: 'delete',
      payload: { id: transactionId },
    });
  });
}
