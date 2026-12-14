import type { Paise } from '../utils/money';

export type AccountType =
  | 'savings'
  | 'current'
  | 'cash'
  | 'upi'
  | 'credit_card'
  | 'digital_wallet'
  | 'other';

export type TransactionType = 'income' | 'expense' | 'transfer';
export type PaymentMethod =
  | 'upi'
  | 'card'
  | 'netbanking'
  | 'cash'
  | 'wallet'
  | 'bank_transfer'
  | 'auto_debit'
  | 'other';

export type TransactionSource = 'manual' | 'sms' | 'recurring';
export type CategoryType = 'expense' | 'income';
export type DateRangePreset = 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'custom';
export type FrequencyType = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type BillFrequency = 'once' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type LoanType = 'personal' | 'home' | 'vehicle' | 'education' | 'credit_card' | 'other';
export type InvestmentType =
  | 'mutual_fund'
  | 'stocks'
  | 'fixed_deposit'
  | 'recurring_deposit'
  | 'ppf'
  | 'gold'
  | 'other';

export interface DateRangeFilter {
  preset: DateRangePreset;
  startIso: string;
  endIso: string;
  label: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  nickname: string | null;
  type: AccountType;
  bank_name: string | null;
  last_four: string | null;
  opening_balance: Paise;
  current_balance: Paise;
  currency: string;
  status: 'active' | 'archived';
  color: string | null;
  icon: string | null;
  created_at: string;
  updated_at: string;
  sync_status?: string;
}

export interface Category {
  id: string;
  user_id: string;
  parent_id: string | null;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  is_default: boolean;
  is_archived: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  type: TransactionType;
  amount: Paise;
  merchant: string | null;
  payment_method: PaymentMethod | null;
  transaction_date: string;
  description: string | null;
  notes: string | null;
  attachment_path: string | null;
  source: TransactionSource;
  reference_id: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  sync_status?: string;
}

export interface TransactionFilters {
  search?: string;
  accountId?: string;
  categoryId?: string;
  type?: TransactionType | 'all';
  startIso?: string;
  endIso?: string;
  sortBy?: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string | null;
  period_type: 'monthly' | 'yearly' | 'custom';
  period_start: string;
  period_end: string;
  amount_limit: Paise;
  alert_75_sent: boolean;
  alert_90_sent: boolean;
  alert_100_sent: boolean;
  created_at: string;
  updated_at: string;
}

export interface BudgetProgress extends Budget {
  categoryName: string;
  categoryColor: string;
  spent: Paise;
  remaining: Paise;
  utilizationPct: number;
  previousSpent: Paise;
  alertLevel: 'ok' | '75' | '90' | '100';
}

export interface RecurringTransaction {
  id: string;
  user_id: string;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  title: string;
  type: TransactionType;
  amount: Paise;
  frequency: FrequencyType;
  start_date: string;
  next_run_date: string;
  end_date: string | null;
  auto_create: boolean;
  is_active: boolean;
  last_run_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Bill {
  id: string;
  user_id: string;
  account_id: string | null;
  category_id: string | null;
  recurring_transaction_id: string | null;
  title: string;
  biller_name: string | null;
  amount: Paise;
  due_date: string;
  frequency: BillFrequency;
  status: 'unpaid' | 'paid' | 'overdue' | 'skipped';
  reminder_days_before: number;
  paid_at: string | null;
  paid_transaction_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  account_id: string | null;
  name: string;
  category: string | null;
  target_amount: Paise;
  current_amount: Paise;
  target_date: string | null;
  status: 'active' | 'completed' | 'paused';
  icon: string | null;
  color: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Loan {
  id: string;
  user_id: string;
  account_id: string | null;
  name: string;
  lender_name: string | null;
  loan_type: LoanType;
  principal_amount: Paise;
  outstanding_principal: Paise;
  emi_amount: Paise;
  interest_rate_bps: number;
  next_emi_date: string | null;
  start_date: string | null;
  end_date: string | null;
  status: 'active' | 'closed';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoanPayment {
  id: string;
  user_id: string;
  loan_id: string;
  account_id: string | null;
  transaction_id: string | null;
  amount: Paise;
  principal_component: Paise;
  interest_component: Paise;
  payment_date: string;
  notes: string | null;
  created_at: string;
}

export interface Investment {
  id: string;
  user_id: string;
  account_id: string | null;
  name: string;
  type: InvestmentType;
  institution: string | null;
  invested_amount: Paise;
  current_value: Paise;
  units_micro: number | null;
  purchase_date: string | null;
  maturity_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  type: 'budget_alert' | 'bill_reminder' | 'emi_reminder' | 'sms_detected' | 'sync_alert' | 'system';
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface SmsImport {
  id: string;
  user_id: string;
  sender: string;
  message_fingerprint: string;
  detected_type: 'income' | 'expense' | 'transfer' | 'reversal' | 'failed';
  amount: Paise | null;
  account_last_four: string | null;
  matched_account_id: string | null;
  suggested_category_id: string | null;
  merchant: string | null;
  payment_method: PaymentMethod | null;
  reference_id: string | null;
  available_balance: Paise | null;
  message_timestamp: string;
  status: 'pending' | 'confirmed' | 'rejected' | 'duplicate';
  transaction_id: string | null;
  created_at: string;
  updated_at: string;
}
