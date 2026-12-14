import type { CategoryType } from '../types/domain';

export interface DefaultCategorySeed {
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  sort_order: number;
}

export const DEFAULT_CATEGORIES: readonly DefaultCategorySeed[] = [
  { name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#ef4444', sort_order: 1 },
  { name: 'Groceries', type: 'expense', icon: 'shopping-basket', color: '#f97316', sort_order: 2 },
  { name: 'Rent', type: 'expense', icon: 'home', color: '#8b5cf6', sort_order: 3 },
  { name: 'Electricity', type: 'expense', icon: 'zap', color: '#eab308', sort_order: 4 },
  { name: 'Water', type: 'expense', icon: 'droplets', color: '#06b6d4', sort_order: 5 },
  { name: 'Internet', type: 'expense', icon: 'wifi', color: '#3b82f6', sort_order: 6 },
  { name: 'Mobile Recharge', type: 'expense', icon: 'smartphone', color: '#6366f1', sort_order: 7 },
  { name: 'Transportation', type: 'expense', icon: 'car', color: '#0ea5e9', sort_order: 8 },
  { name: 'Fuel', type: 'expense', icon: 'fuel', color: '#f59e0b', sort_order: 9 },
  { name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#ec4899', sort_order: 10 },
  { name: 'Healthcare', type: 'expense', icon: 'heart-pulse', color: '#10b981', sort_order: 11 },
  { name: 'Education', type: 'expense', icon: 'graduation-cap', color: '#14b8a6', sort_order: 12 },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#a855f7', sort_order: 13 },
  { name: 'Travel', type: 'expense', icon: 'plane', color: '#0284c7', sort_order: 14 },
  { name: 'Insurance', type: 'expense', icon: 'shield-check', color: '#0f766e', sort_order: 15 },
  { name: 'EMI', type: 'expense', icon: 'landmark', color: '#dc2626', sort_order: 16 },
  { name: 'Personal Care', type: 'expense', icon: 'sparkles', color: '#f43f5e', sort_order: 17 },
  { name: 'Household', type: 'expense', icon: 'sofa', color: '#64748b', sort_order: 18 },
  { name: 'Gifts', type: 'expense', icon: 'gift', color: '#d946ef', sort_order: 19 },
  { name: 'Miscellaneous', type: 'expense', icon: 'ellipsis', color: '#475569', sort_order: 20 },

  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#16a34a', sort_order: 1 },
  { name: 'Business Income', type: 'income', icon: 'building-2', color: '#15803d', sort_order: 2 },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#0d9488', sort_order: 3 },
  { name: 'Interest', type: 'income', icon: 'percent', color: '#059669', sort_order: 4 },
  { name: 'Rental Income', type: 'income', icon: 'key-round', color: '#22c55e', sort_order: 5 },
  { name: 'Refund', type: 'income', icon: 'rotate-ccw', color: '#10b981', sort_order: 6 },
  { name: 'Other Income', type: 'income', icon: 'plus-circle', color: '#65a30d', sort_order: 7 },
];
