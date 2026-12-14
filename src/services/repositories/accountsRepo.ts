import { getLocalDatabase, runInLocalTransaction } from '../sqlite/database';
import { generateUuid } from '../../utils/uuid';
import type { Account, AccountType } from '../../types/domain';
import { writeAndEnqueue } from './baseRepo';

export interface SaveAccountInput {
  name: string;
  nickname?: string;
  type: AccountType;
  bank_name?: string;
  last_four?: string;
  opening_balance_paise: number;
  color?: string;
}

export async function listAccounts(userId: string, includeArchived = true): Promise<Account[]> {
  const db = await getLocalDatabase();
  const query = includeArchived
    ? `SELECT * FROM accounts WHERE user_id = ? AND deleted_at IS NULL ORDER BY status ASC, created_at ASC`
    : `SELECT * FROM accounts WHERE user_id = ? AND deleted_at IS NULL AND status = 'active' ORDER BY created_at ASC`;

  return db.getAllAsync<Account>(query, [userId]);
}

export async function getAccountById(userId: string, accountId: string): Promise<Account | null> {
  const db = await getLocalDatabase();
  return db.getFirstAsync<Account>(
    'SELECT * FROM accounts WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    [accountId, userId],
  );
}

export async function createAccount(userId: string, input: SaveAccountInput): Promise<Account> {
  const id = generateUuid();
  const now = new Date().toISOString();
  const opening = Math.trunc(input.opening_balance_paise);

  const row: Account = {
    id,
    user_id: userId,
    name: input.name.trim(),
    nickname: input.nickname?.trim() || null,
    type: input.type,
    bank_name: input.bank_name?.trim() || null,
    last_four: input.last_four?.trim() || null,
    opening_balance: opening,
    current_balance: opening,
    currency: 'INR',
    status: 'active',
    color: input.color || '#0A66C2',
    icon: null,
    created_at: now,
    updated_at: now,
    sync_status: 'pending',
  };

  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'accounts',
      entityId: id,
      operation: 'create',
      sqliteRow: {
        ...row,
        server_updated_at: null,
        deleted_at: null,
      },
      remotePayload: {
        id: row.id,
        user_id: row.user_id,
        name: row.name,
        nickname: row.nickname,
        type: row.type,
        bank_name: row.bank_name,
        last_four: row.last_four,
        opening_balance: row.opening_balance,
        current_balance: row.current_balance,
        currency: row.currency,
        status: row.status,
        color: row.color,
        icon: row.icon,
        created_at: row.created_at,
        updated_at: row.updated_at,
      },
    });
  });

  return row;
}

export async function updateAccount(
  userId: string,
  accountId: string,
  input: Partial<SaveAccountInput> & { status?: 'active' | 'archived' },
): Promise<Account> {
  const now = new Date().toISOString();

  return runInLocalTransaction(async (txn) => {
    const existing = await txn.getFirstAsync<Account & { server_updated_at: string | null }>(
      'SELECT * FROM accounts WHERE id = ? AND user_id = ?',
      [accountId, userId],
    );
    if (!existing) {
      throw new Error('Account not found');
    }

    const updatedOpening =
      input.opening_balance_paise !== undefined
        ? Math.trunc(input.opening_balance_paise)
        : existing.opening_balance;
    const openingDelta = updatedOpening - existing.opening_balance;

    const updated: Account = {
      ...existing,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      nickname:
        input.nickname !== undefined ? input.nickname.trim() || null : existing.nickname,
      type: input.type ?? existing.type,
      bank_name:
        input.bank_name !== undefined ? input.bank_name.trim() || null : existing.bank_name,
      last_four:
        input.last_four !== undefined ? input.last_four.trim() || null : existing.last_four,
      opening_balance: updatedOpening,
      current_balance: existing.current_balance + openingDelta,
      status: input.status ?? existing.status,
      color: input.color ?? existing.color,
      updated_at: now,
      sync_status: 'pending',
    };

    await writeAndEnqueue(txn, {
      userId,
      entityType: 'accounts',
      entityId: accountId,
      operation: 'update',
      baseServerUpdatedAt: existing.server_updated_at,
      sqliteRow: {
        id: updated.id,
        user_id: updated.user_id,
        name: updated.name,
        nickname: updated.nickname,
        type: updated.type,
        bank_name: updated.bank_name,
        last_four: updated.last_four,
        opening_balance: updated.opening_balance,
        current_balance: updated.current_balance,
        currency: updated.currency,
        status: updated.status,
        color: updated.color,
        icon: updated.icon,
        created_at: updated.created_at,
        updated_at: updated.updated_at,
        sync_status: 'pending',
      },
      remotePayload: {
        id: updated.id,
        user_id: updated.user_id,
        name: updated.name,
        nickname: updated.nickname,
        type: updated.type,
        bank_name: updated.bank_name,
        last_four: updated.last_four,
        opening_balance: updated.opening_balance,
        current_balance: updated.current_balance,
        currency: updated.currency,
        status: updated.status,
        color: updated.color,
        icon: updated.icon,
        updated_at: updated.updated_at,
      },
    });

    return updated;
  });
}
