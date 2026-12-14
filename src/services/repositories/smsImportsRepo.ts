import { getLocalDatabase, runInLocalTransaction } from '../sqlite/database';
import { generateUuid } from '../../utils/uuid';
import { findDuplicateTransaction } from '../../utils/financeMath';
import { formatINR } from '../../utils/money';
import type { SmsImport, TransactionType } from '../../types/domain';
import { listAccounts } from './accountsRepo';
import { ensureLocalDefaultCategories } from './categoriesRepo';
import { listTransactions, createTransaction } from './transactionsRepo';
import { writeAndEnqueue } from './baseRepo';
import { parseFinancialSms, type RawSmsMessage } from '../sms/smsParser';
import { computeSmsFingerprint } from '../sms/smsFingerprint';
import { suggestCategoryForSms } from '../sms/categoryMatcher';

export async function listSmsImports(
  userId: string,
  status?: SmsImport['status'],
): Promise<SmsImport[]> {
  const db = await getLocalDatabase();
  if (status) {
    return db.getAllAsync<SmsImport>(
      'SELECT * FROM sms_imports WHERE user_id = ? AND status = ? ORDER BY message_timestamp DESC',
      [userId, status],
    );
  }
  return db.getAllAsync<SmsImport>(
    'SELECT * FROM sms_imports WHERE user_id = ? ORDER BY message_timestamp DESC LIMIT 100',
    [userId],
  );
}

/**
 * Processes raw incoming/scanned SMS messages locally, discarding non-financial/OTP/promo messages
 * and deduplicating by SHA-256 fingerprint and existing transaction reference IDs.
 * Never persists raw SMS message bodies.
 */
export async function ingestSmsMessages(
  userId: string,
  messages: readonly RawSmsMessage[],
): Promise<{ imported: number; duplicates: number; ignored: number }> {
  const [accounts, categories, existingTxs, db] = await Promise.all([
    listAccounts(userId, false),
    ensureLocalDefaultCategories(userId),
    listTransactions(userId),
    getLocalDatabase(),
  ]);

  let imported = 0;
  let duplicates = 0;
  let ignored = 0;

  for (const msg of messages) {
    const parsed = parseFinancialSms(msg);
    if (!parsed) {
      ignored += 1;
      continue;
    }

    const fingerprint = await computeSmsFingerprint(parsed.fingerprintSeed);

    const existingImport = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM sms_imports WHERE user_id = ? AND message_fingerprint = ?',
      [userId, fingerprint],
    );
    if (existingImport) {
      duplicates += 1;
      continue;
    }

    const matchedAccount = parsed.accountLastFour
      ? accounts.find((a) => a.last_four === parsed.accountLastFour) ?? null
      : null;

    const candidateTxType: TransactionType =
      parsed.detectedType === 'income' || parsed.detectedType === 'reversal'
        ? 'income'
        : parsed.detectedType === 'transfer'
          ? 'transfer'
          : 'expense';

    const duplicateTx =
      matchedAccount && parsed.amountPaise
        ? findDuplicateTransaction(
            {
              account_id: matchedAccount.id,
              type: candidateTxType,
              amount: parsed.amountPaise,
              transaction_date: parsed.messageTimestampIso,
              reference_id: parsed.referenceId,
            },
            existingTxs,
          )
        : parsed.referenceId
          ? existingTxs.find(
              (tx) =>
                !tx.deleted_at &&
                tx.reference_id?.trim().toLowerCase() === parsed.referenceId?.trim().toLowerCase(),
            ) ?? null
          : null;

    const status: SmsImport['status'] = duplicateTx ? 'duplicate' : 'pending';
    const suggestedCategoryId = suggestCategoryForSms(
      parsed.merchant,
      parsed.detectedType,
      categories,
    );

    const id = generateUuid();
    const now = new Date().toISOString();

    const record: SmsImport = {
      id,
      user_id: userId,
      sender: parsed.sender,
      message_fingerprint: fingerprint,
      detected_type: parsed.detectedType,
      amount: parsed.amountPaise,
      account_last_four: parsed.accountLastFour,
      matched_account_id: matchedAccount?.id ?? null,
      suggested_category_id: suggestedCategoryId,
      merchant: parsed.merchant,
      payment_method: parsed.paymentMethod,
      reference_id: parsed.referenceId,
      available_balance: parsed.availableBalancePaise,
      message_timestamp: parsed.messageTimestampIso,
      status,
      transaction_id: duplicateTx?.id ?? null,
      created_at: now,
      updated_at: now,
    };

    await runInLocalTransaction(async (txn) => {
      await writeAndEnqueue(txn, {
        userId,
        entityType: 'sms_imports',
        entityId: id,
        operation: 'create',
        sqliteRow: { ...record, server_updated_at: null, sync_status: 'pending' },
        remotePayload: { ...record },
      });

      if (status === 'pending' && parsed.detectedType !== 'failed' && parsed.amountPaise) {
        const notifId = generateUuid();
        await writeAndEnqueue(txn, {
          userId,
          entityType: 'notifications',
          entityId: notifId,
          operation: 'create',
          sqliteRow: {
            id: notifId,
            user_id: userId,
            type: 'sms_detected',
            title: `Detected ${parsed.detectedType}: ${formatINR(parsed.amountPaise)}`,
            body: `${parsed.merchant || parsed.sender} · Tap to review and confirm`,
            data_json: JSON.stringify({ sms_import_id: id }),
            is_read: 0,
            read_at: null,
            created_at: now,
            server_updated_at: null,
            sync_status: 'pending',
          },
          remotePayload: {
            id: notifId,
            user_id: userId,
            type: 'sms_detected',
            title: `Detected ${parsed.detectedType}: ${formatINR(parsed.amountPaise)}`,
            body: `${parsed.merchant || parsed.sender} · Tap to review and confirm`,
            data: { sms_import_id: id },
            is_read: false,
            read_at: null,
            created_at: now,
          },
        });
      }
    });

    if (status === 'duplicate') {
      duplicates += 1;
    } else {
      imported += 1;
    }
  }

  return { imported, duplicates, ignored };
}

export async function confirmSmsImport(
  userId: string,
  smsImportId: string,
  overrides: {
    accountId: string;
    categoryId?: string | null;
    amountPaise?: number;
    type?: TransactionType;
    merchant?: string;
    notes?: string;
  },
): Promise<void> {
  const db = await getLocalDatabase();
  const row = await db.getFirstAsync<SmsImport & { server_updated_at: string | null }>(
    'SELECT * FROM sms_imports WHERE id = ? AND user_id = ?',
    [smsImportId, userId],
  );
  if (!row || row.status === 'confirmed') return;

  const amount = Math.trunc(overrides.amountPaise ?? row.amount ?? 0);
  if (amount <= 0) {
    throw new Error('Confirmed transaction must have a positive amount');
  }

  const txType: TransactionType =
    overrides.type ??
    (row.detected_type === 'income' || row.detected_type === 'reversal'
      ? 'income'
      : row.detected_type === 'transfer'
        ? 'transfer'
        : 'expense');

  const createdTx = await createTransaction(userId, {
    type: txType,
    amount_paise: amount,
    account_id: overrides.accountId,
    category_id: overrides.categoryId ?? row.suggested_category_id,
    merchant: overrides.merchant ?? row.merchant ?? row.sender,
    payment_method: row.payment_method,
    transaction_date: row.message_timestamp,
    description: `SMS from ${row.sender}`,
    notes: overrides.notes,
    source: 'sms',
    reference_id: row.reference_id ?? undefined,
  });

  const now = new Date().toISOString();
  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'sms_imports',
      entityId: row.id,
      operation: 'update',
      baseServerUpdatedAt: row.server_updated_at,
      sqliteRow: {
        id: row.id,
        user_id: userId,
        matched_account_id: overrides.accountId,
        suggested_category_id: overrides.categoryId ?? row.suggested_category_id,
        status: 'confirmed',
        transaction_id: createdTx.id,
        updated_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: row.id,
        user_id: userId,
        sender: row.sender,
        message_fingerprint: row.message_fingerprint,
        detected_type: row.detected_type,
        amount: row.amount,
        account_last_four: row.account_last_four,
        matched_account_id: overrides.accountId,
        suggested_category_id: overrides.categoryId ?? row.suggested_category_id,
        merchant: row.merchant,
        payment_method: row.payment_method,
        reference_id: row.reference_id,
        available_balance: row.available_balance,
        message_timestamp: row.message_timestamp,
        status: 'confirmed',
        transaction_id: createdTx.id,
        updated_at: now,
      },
    });
  });
}

export async function rejectSmsImport(userId: string, smsImportId: string): Promise<void> {
  const db = await getLocalDatabase();
  const row = await db.getFirstAsync<SmsImport & { server_updated_at: string | null }>(
    'SELECT * FROM sms_imports WHERE id = ? AND user_id = ?',
    [smsImportId, userId],
  );
  if (!row) return;

  const now = new Date().toISOString();
  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'sms_imports',
      entityId: row.id,
      operation: 'update',
      baseServerUpdatedAt: row.server_updated_at,
      sqliteRow: {
        id: row.id,
        user_id: userId,
        status: 'rejected',
        updated_at: now,
        sync_status: 'pending',
      },
      remotePayload: {
        id: row.id,
        user_id: userId,
        sender: row.sender,
        message_fingerprint: row.message_fingerprint,
        detected_type: row.detected_type,
        amount: row.amount,
        account_last_four: row.account_last_four,
        matched_account_id: row.matched_account_id,
        suggested_category_id: row.suggested_category_id,
        merchant: row.merchant,
        payment_method: row.payment_method,
        reference_id: row.reference_id,
        available_balance: row.available_balance,
        message_timestamp: row.message_timestamp,
        status: 'rejected',
        transaction_id: row.transaction_id,
        updated_at: now,
      },
    });
  });
}
