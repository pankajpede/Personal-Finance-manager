import { z } from 'zod';

export const accountFormSchema = z.object({
  name: z.string().trim().min(1, 'Account name is required').max(60),
  nickname: z.string().trim().max(40).optional().default(''),
  type: z.enum(['savings', 'current', 'cash', 'upi', 'credit_card', 'digital_wallet', 'other']),
  bank_name: z.string().trim().max(60).optional().default(''),
  last_four: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[0-9]{4}$/.test(v), 'Last 4 digits must be 4 numbers')
    .optional()
    .default(''),
  opening_balance_paise: z.number().int(),
  color: z.string().trim().optional().default('#0A66C2'),
});

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(40),
  type: z.enum(['expense', 'income']),
  parent_id: z.string().uuid().nullable().optional().default(null),
  icon: z.string().trim().min(1).default('tag'),
  color: z.string().trim().min(4).default('#0A66C2'),
});

export const transactionFormSchema = z
  .object({
    type: z.enum(['income', 'expense', 'transfer']),
    amount_paise: z.number().int().positive('Amount must be greater than ₹0'),
    account_id: z.string().uuid('Please select an account'),
    to_account_id: z.string().uuid().nullable().optional().default(null),
    category_id: z.string().uuid().nullable().optional().default(null),
    subcategory_id: z.string().uuid().nullable().optional().default(null),
    merchant: z.string().trim().max(80).optional().default(''),
    payment_method: z
      .enum(['upi', 'card', 'netbanking', 'cash', 'wallet', 'bank_transfer', 'auto_debit', 'other'])
      .nullable()
      .optional()
      .default(null),
    transaction_date: z.string().min(1, 'Date is required'),
    description: z.string().trim().max(140).optional().default(''),
    notes: z.string().trim().max(500).optional().default(''),
    reference_id: z.string().trim().max(80).optional().default(''),
    attachment_path: z.string().trim().nullable().optional().default(null),
  })
  .refine(
    (data) => data.type !== 'transfer' || (data.to_account_id && data.to_account_id !== data.account_id),
    {
      message: 'Transfer requires a different destination account',
      path: ['to_account_id'],
    },
  );

export const budgetFormSchema = z.object({
  category_id: z.string().uuid().nullable().optional().default(null),
  period_type: z.enum(['monthly', 'yearly', 'custom']).default('monthly'),
  period_start: z.string().min(10),
  period_end: z.string().min(10),
  amount_limit_paise: z.number().int().positive('Budget limit must be greater than ₹0'),
});

export const billFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(80),
  biller_name: z.string().trim().max(80).optional().default(''),
  amount_paise: z.number().int().positive('Amount must be greater than ₹0'),
  due_date: z.string().min(10, 'Due date is required'),
  frequency: z.enum(['once', 'weekly', 'monthly', 'quarterly', 'yearly']).default('monthly'),
  account_id: z.string().uuid().nullable().optional().default(null),
  category_id: z.string().uuid().nullable().optional().default(null),
  reminder_days_before: z.number().int().min(0).max(30).default(3),
  notes: z.string().trim().max(300).optional().default(''),
});

export const savingsGoalFormSchema = z.object({
  name: z.string().trim().min(1, 'Goal name is required').max(60),
  category: z.string().trim().max(40).optional().default(''),
  target_amount_paise: z.number().int().positive('Target amount must be greater than ₹0'),
  current_amount_paise: z.number().int().min(0).default(0),
  target_date: z.string().nullable().optional().default(null),
  account_id: z.string().uuid().nullable().optional().default(null),
  notes: z.string().trim().max(300).optional().default(''),
});

export const loanFormSchema = z.object({
  name: z.string().trim().min(1, 'Loan name is required').max(60),
  lender_name: z.string().trim().max(60).optional().default(''),
  loan_type: z.enum(['personal', 'home', 'vehicle', 'education', 'credit_card', 'other']),
  principal_amount_paise: z.number().int().positive('Principal must be greater than ₹0'),
  outstanding_principal_paise: z.number().int().min(0),
  emi_amount_paise: z.number().int().min(0).default(0),
  interest_rate_bps: z.number().int().min(0).max(10000).default(0),
  next_emi_date: z.string().nullable().optional().default(null),
  account_id: z.string().uuid().nullable().optional().default(null),
  notes: z.string().trim().max(300).optional().default(''),
});

export const investmentFormSchema = z.object({
  name: z.string().trim().min(1, 'Investment name is required').max(60),
  type: z.enum([
    'mutual_fund',
    'stocks',
    'fixed_deposit',
    'recurring_deposit',
    'ppf',
    'gold',
    'other',
  ]),
  institution: z.string().trim().max(60).optional().default(''),
  invested_amount_paise: z.number().int().min(0),
  current_value_paise: z.number().int().min(0),
  purchase_date: z.string().nullable().optional().default(null),
  maturity_date: z.string().nullable().optional().default(null),
  notes: z.string().trim().max(300).optional().default(''),
});
