import { DEFAULT_CATEGORIES } from '../../constants/defaultCategories';
import { getLocalDatabase, runInLocalTransaction } from '../sqlite/database';
import { generateUuid } from '../../utils/uuid';
import type { Category, CategoryType } from '../../types/domain';
import { boolFromSqlite, deleteAndEnqueue, writeAndEnqueue } from './baseRepo';

interface RawCategoryRow {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  is_default: number;
  is_archived: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapCategory(row: RawCategoryRow): Category {
  return {
    ...row,
    is_default: boolFromSqlite(row.is_default),
    is_archived: boolFromSqlite(row.is_archived),
  };
}

export async function listCategories(userId: string): Promise<Category[]> {
  const db = await getLocalDatabase();
  const rows = await db.getAllAsync<RawCategoryRow>(
    `SELECT * FROM categories
     WHERE user_id = ? AND deleted_at IS NULL AND is_archived = 0
     ORDER BY type ASC, sort_order ASC, name ASC`,
    [userId],
  );
  return rows.map(mapCategory);
}

/**
 * Seeds default categories into local SQLite if the user currently has zero categories locally
 * (for example, when first launched offline before initial pull completes).
 */
export async function ensureLocalDefaultCategories(userId: string): Promise<Category[]> {
  const existing = await listCategories(userId);
  if (existing.length > 0) {
    return existing;
  }

  const now = new Date().toISOString();
  await runInLocalTransaction(async (txn) => {
    const countRow = await txn.getFirstAsync<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM categories WHERE user_id = ?',
      [userId],
    );
    if ((countRow?.cnt ?? 0) > 0) {
      return;
    }

    for (const seed of DEFAULT_CATEGORIES) {
      const id = generateUuid();
      await writeAndEnqueue(txn, {
        userId,
        entityType: 'categories',
        entityId: id,
        operation: 'create',
        sqliteRow: {
          id,
          user_id: userId,
          parent_id: null,
          name: seed.name,
          type: seed.type,
          icon: seed.icon,
          color: seed.color,
          is_default: 1,
          is_archived: 0,
          sort_order: seed.sort_order,
          created_at: now,
          updated_at: now,
          deleted_at: null,
          server_updated_at: null,
          sync_status: 'pending',
        },
        remotePayload: {
          id,
          user_id: userId,
          parent_id: null,
          name: seed.name,
          type: seed.type,
          icon: seed.icon,
          color: seed.color,
          is_default: true,
          is_archived: false,
          sort_order: seed.sort_order,
          created_at: now,
          updated_at: now,
        },
      });
    }
  });

  return listCategories(userId);
}

export async function createCategory(
  userId: string,
  input: {
    name: string;
    type: CategoryType;
    parent_id?: string | null;
    icon: string;
    color: string;
  },
): Promise<Category> {
  const id = generateUuid();
  const now = new Date().toISOString();

  const category: Category = {
    id,
    user_id: userId,
    parent_id: input.parent_id ?? null,
    name: input.name.trim(),
    type: input.type,
    icon: input.icon || 'tag',
    color: input.color || '#0A66C2',
    is_default: false,
    is_archived: false,
    sort_order: 100,
    created_at: now,
    updated_at: now,
  };

  await runInLocalTransaction(async (txn) => {
    await writeAndEnqueue(txn, {
      userId,
      entityType: 'categories',
      entityId: id,
      operation: 'create',
      sqliteRow: {
        id: category.id,
        user_id: category.user_id,
        parent_id: category.parent_id,
        name: category.name,
        type: category.type,
        icon: category.icon,
        color: category.color,
        is_default: 0,
        is_archived: 0,
        sort_order: category.sort_order,
        created_at: now,
        updated_at: now,
        deleted_at: null,
        server_updated_at: null,
        sync_status: 'pending',
      },
      remotePayload: {
        ...category,
      },
    });
  });

  return category;
}

export async function deleteCategory(userId: string, categoryId: string): Promise<void> {
  await runInLocalTransaction(async (txn) => {
    await deleteAndEnqueue(txn, {
      userId,
      entityType: 'categories',
      entityId: categoryId,
    });
  });
}
