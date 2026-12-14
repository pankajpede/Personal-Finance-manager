-- ============================================================================
-- 0001: Initial Personal Finance Manager Schema, Indexes, RLS & Storage
-- Monetary amounts are stored as BIGINT integer paise (1 INR = 100 paise).
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Shared updated_at trigger function (SECURITY INVOKER, locked search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon;

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  currency text not null default 'INR',
  date_format text not null default 'DD/MM/YYYY',
  theme_preference text not null default 'system'
    check (theme_preference in ('light', 'dark', 'system')),
  sms_detection_enabled boolean not null default false,
  notifications_enabled boolean not null default true,
  budget_alert_thresholds int[] not null default '{75,90,100}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ----------------------------------------------------------------------------
-- 2. accounts
-- ----------------------------------------------------------------------------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  nickname text,
  type text not null
    check (type in ('savings', 'current', 'cash', 'upi', 'credit_card', 'digital_wallet', 'other')),
  bank_name text,
  last_four text check (last_four is null or last_four ~ '^[0-9]{4}$'),
  opening_balance bigint not null default 0,
  current_balance bigint not null default 0,
  currency text not null default 'INR',
  status text not null default 'active' check (status in ('active', 'archived')),
  color text,
  icon text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index accounts_user_id_idx on public.accounts (user_id);
create index accounts_user_status_idx on public.accounts (user_id, status);

create trigger trg_accounts_updated_at
  before update on public.accounts
  for each row execute function public.set_updated_at();

alter table public.accounts enable row level security;

create policy accounts_select_own on public.accounts
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy accounts_insert_own on public.accounts
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy accounts_update_own on public.accounts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy accounts_delete_own on public.accounts
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 3. categories (supports user-defined subcategories via parent_id)
-- ----------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.categories(id) on delete cascade,
  name text not null,
  type text not null check (type in ('expense', 'income')),
  icon text not null default 'tag',
  color text not null default '#01205f',
  is_default boolean not null default false,
  is_archived boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index categories_user_id_idx on public.categories (user_id);
create index categories_parent_id_idx on public.categories (parent_id);
create unique index categories_unique_name_idx
  on public.categories (
    user_id,
    type,
    lower(name),
    coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );

create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;

create policy categories_select_own on public.categories
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy categories_insert_own on public.categories
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy categories_update_own on public.categories
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy categories_delete_own on public.categories
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 4. transactions
-- ----------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  to_account_id uuid references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  subcategory_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount bigint not null check (amount > 0),
  merchant text,
  payment_method text
    check (
      payment_method is null
      or payment_method in ('upi', 'card', 'netbanking', 'cash', 'wallet', 'bank_transfer', 'auto_debit', 'other')
    ),
  transaction_date timestamptz not null default now(),
  description text,
  notes text,
  attachment_path text,
  source text not null default 'manual' check (source in ('manual', 'sms', 'recurring')),
  reference_id text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_transfer_accounts_chk check (
    (type = 'transfer' and to_account_id is not null and to_account_id <> account_id)
    or (type <> 'transfer' and to_account_id is null)
  )
);

create index transactions_user_date_idx
  on public.transactions (user_id, transaction_date desc)
  where deleted_at is null;
create index transactions_account_id_idx on public.transactions (account_id);
create index transactions_to_account_id_idx on public.transactions (to_account_id);
create index transactions_category_id_idx on public.transactions (category_id);
create index transactions_subcategory_id_idx on public.transactions (subcategory_id);
create index transactions_reference_id_idx
  on public.transactions (user_id, reference_id)
  where reference_id is not null;

create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

alter table public.transactions enable row level security;

create policy transactions_select_own on public.transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy transactions_insert_own on public.transactions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy transactions_update_own on public.transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy transactions_delete_own on public.transactions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 5. budgets
-- ----------------------------------------------------------------------------
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  period_type text not null default 'monthly' check (period_type in ('monthly', 'yearly', 'custom')),
  period_start date not null,
  period_end date not null,
  amount_limit bigint not null check (amount_limit > 0),
  alert_75_sent boolean not null default false,
  alert_90_sent boolean not null default false,
  alert_100_sent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint budgets_period_chk check (period_end >= period_start)
);

create index budgets_user_id_idx on public.budgets (user_id);
create index budgets_category_id_idx on public.budgets (category_id);
create unique index budgets_unique_period_idx
  on public.budgets (
    user_id,
    coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid),
    period_type,
    period_start
  );

create trigger trg_budgets_updated_at
  before update on public.budgets
  for each row execute function public.set_updated_at();

alter table public.budgets enable row level security;

create policy budgets_select_own on public.budgets
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy budgets_insert_own on public.budgets
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy budgets_update_own on public.budgets
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy budgets_delete_own on public.budgets
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. recurring_transactions
-- ----------------------------------------------------------------------------
create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete cascade,
  to_account_id uuid references public.accounts(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  title text not null,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount bigint not null check (amount > 0),
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'quarterly', 'yearly')),
  start_date date not null,
  next_run_date date not null,
  end_date date,
  auto_create boolean not null default false,
  is_active boolean not null default true,
  last_run_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index recurring_transactions_user_id_idx on public.recurring_transactions (user_id);
create index recurring_transactions_account_id_idx on public.recurring_transactions (account_id);
create index recurring_transactions_to_account_id_idx on public.recurring_transactions (to_account_id);
create index recurring_transactions_category_id_idx on public.recurring_transactions (category_id);
create index recurring_transactions_next_run_idx
  on public.recurring_transactions (user_id, next_run_date)
  where is_active = true;

create trigger trg_recurring_transactions_updated_at
  before update on public.recurring_transactions
  for each row execute function public.set_updated_at();

alter table public.recurring_transactions enable row level security;

create policy recurring_transactions_select_own on public.recurring_transactions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy recurring_transactions_insert_own on public.recurring_transactions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy recurring_transactions_update_own on public.recurring_transactions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy recurring_transactions_delete_own on public.recurring_transactions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. bills
-- ----------------------------------------------------------------------------
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  recurring_transaction_id uuid references public.recurring_transactions(id) on delete set null,
  title text not null,
  biller_name text,
  amount bigint not null check (amount > 0),
  due_date date not null,
  frequency text not null default 'monthly'
    check (frequency in ('once', 'weekly', 'monthly', 'quarterly', 'yearly')),
  status text not null default 'unpaid'
    check (status in ('unpaid', 'paid', 'overdue', 'skipped')),
  reminder_days_before int not null default 3 check (reminder_days_before >= 0),
  paid_at timestamptz,
  paid_transaction_id uuid references public.transactions(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index bills_user_due_idx on public.bills (user_id, due_date);
create index bills_account_id_idx on public.bills (account_id);
create index bills_category_id_idx on public.bills (category_id);
create index bills_recurring_id_idx on public.bills (recurring_transaction_id);
create index bills_paid_tx_id_idx on public.bills (paid_transaction_id);

create trigger trg_bills_updated_at
  before update on public.bills
  for each row execute function public.set_updated_at();

alter table public.bills enable row level security;

create policy bills_select_own on public.bills
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy bills_insert_own on public.bills
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy bills_update_own on public.bills
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy bills_delete_own on public.bills
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 8. savings_goals
-- ----------------------------------------------------------------------------
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  name text not null,
  category text,
  target_amount bigint not null check (target_amount > 0),
  current_amount bigint not null default 0 check (current_amount >= 0),
  target_date date,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  icon text,
  color text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index savings_goals_user_id_idx on public.savings_goals (user_id);
create index savings_goals_account_id_idx on public.savings_goals (account_id);

create trigger trg_savings_goals_updated_at
  before update on public.savings_goals
  for each row execute function public.set_updated_at();

alter table public.savings_goals enable row level security;

create policy savings_goals_select_own on public.savings_goals
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy savings_goals_insert_own on public.savings_goals
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy savings_goals_update_own on public.savings_goals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy savings_goals_delete_own on public.savings_goals
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 9. loans
-- ----------------------------------------------------------------------------
create table public.loans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  name text not null,
  lender_name text,
  loan_type text not null
    check (loan_type in ('personal', 'home', 'vehicle', 'education', 'credit_card', 'other')),
  principal_amount bigint not null check (principal_amount > 0),
  outstanding_principal bigint not null check (outstanding_principal >= 0),
  emi_amount bigint not null default 0 check (emi_amount >= 0),
  interest_rate_bps int not null default 0 check (interest_rate_bps >= 0),
  next_emi_date date,
  start_date date,
  end_date date,
  status text not null default 'active' check (status in ('active', 'closed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index loans_user_id_idx on public.loans (user_id);
create index loans_account_id_idx on public.loans (account_id);

create trigger trg_loans_updated_at
  before update on public.loans
  for each row execute function public.set_updated_at();

alter table public.loans enable row level security;

create policy loans_select_own on public.loans
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy loans_insert_own on public.loans
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy loans_update_own on public.loans
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy loans_delete_own on public.loans
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 10. loan_payments
-- ----------------------------------------------------------------------------
create table public.loan_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  loan_id uuid not null references public.loans(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  transaction_id uuid references public.transactions(id) on delete set null,
  amount bigint not null check (amount > 0),
  principal_component bigint not null default 0 check (principal_component >= 0),
  interest_component bigint not null default 0 check (interest_component >= 0),
  payment_date date not null,
  notes text,
  created_at timestamptz not null default now()
);

create index loan_payments_user_id_idx on public.loan_payments (user_id);
create index loan_payments_loan_id_idx on public.loan_payments (loan_id);
create index loan_payments_account_id_idx on public.loan_payments (account_id);
create index loan_payments_transaction_id_idx on public.loan_payments (transaction_id);

alter table public.loan_payments enable row level security;

create policy loan_payments_select_own on public.loan_payments
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy loan_payments_insert_own on public.loan_payments
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy loan_payments_update_own on public.loan_payments
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy loan_payments_delete_own on public.loan_payments
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 11. investments
-- ----------------------------------------------------------------------------
create table public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.accounts(id) on delete set null,
  name text not null,
  type text not null
    check (type in ('mutual_fund', 'stocks', 'fixed_deposit', 'recurring_deposit', 'ppf', 'gold', 'other')),
  institution text,
  invested_amount bigint not null default 0 check (invested_amount >= 0),
  current_value bigint not null default 0 check (current_value >= 0),
  units_micro bigint,
  purchase_date date,
  maturity_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index investments_user_id_idx on public.investments (user_id);
create index investments_account_id_idx on public.investments (account_id);

create trigger trg_investments_updated_at
  before update on public.investments
  for each row execute function public.set_updated_at();

alter table public.investments enable row level security;

create policy investments_select_own on public.investments
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy investments_insert_own on public.investments
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy investments_update_own on public.investments
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy investments_delete_own on public.investments
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 12. sms_imports (metadata & parsed fields only; never full SMS inbox)
-- ----------------------------------------------------------------------------
create table public.sms_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sender text not null,
  message_fingerprint text not null,
  detected_type text not null
    check (detected_type in ('income', 'expense', 'transfer', 'reversal', 'failed')),
  amount bigint check (amount is null or amount > 0),
  account_last_four text,
  matched_account_id uuid references public.accounts(id) on delete set null,
  suggested_category_id uuid references public.categories(id) on delete set null,
  merchant text,
  payment_method text,
  reference_id text,
  available_balance bigint,
  message_timestamp timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'rejected', 'duplicate')),
  transaction_id uuid references public.transactions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index sms_imports_user_status_idx on public.sms_imports (user_id, status);
create index sms_imports_matched_account_idx on public.sms_imports (matched_account_id);
create index sms_imports_suggested_category_idx on public.sms_imports (suggested_category_id);
create index sms_imports_transaction_id_idx on public.sms_imports (transaction_id);
create unique index sms_imports_user_fingerprint_idx
  on public.sms_imports (user_id, message_fingerprint);

create trigger trg_sms_imports_updated_at
  before update on public.sms_imports
  for each row execute function public.set_updated_at();

alter table public.sms_imports enable row level security;

create policy sms_imports_select_own on public.sms_imports
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy sms_imports_insert_own on public.sms_imports
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy sms_imports_update_own on public.sms_imports
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy sms_imports_delete_own on public.sms_imports
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 13. notifications
-- ----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null
    check (type in ('budget_alert', 'bill_reminder', 'emi_reminder', 'sms_detected', 'sync_alert', 'system')),
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_unread_idx
  on public.notifications (user_id, is_read, created_at desc);

alter table public.notifications enable row level security;

create policy notifications_select_own on public.notifications
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy notifications_insert_own on public.notifications
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy notifications_update_own on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy notifications_delete_own on public.notifications
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- Data API Grants (strictly authenticated only; never anon)
-- ----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- ----------------------------------------------------------------------------
-- Private Storage Bucket for Transaction Receipts
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy receipts_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy receipts_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy receipts_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy receipts_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
