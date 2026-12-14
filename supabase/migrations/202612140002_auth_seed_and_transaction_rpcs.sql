-- ============================================================================
-- 0002: Auth User Provisioning, Default Category Seeding & Atomic Tx RPCs
-- ============================================================================

-- Seed all 20 default expense categories and 7 default income categories
-- in private schema so it is not directly exposed via Data API.
create or replace function private.seed_default_categories(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.categories (user_id, name, type, icon, color, is_default, sort_order)
  values
    -- Expense categories (Module 4)
    (p_user_id, 'Food & Dining', 'expense', 'utensils', '#ef4444', true, 1),
    (p_user_id, 'Groceries', 'expense', 'shopping-basket', '#f97316', true, 2),
    (p_user_id, 'Rent', 'expense', 'home', '#8b5cf6', true, 3),
    (p_user_id, 'Electricity', 'expense', 'zap', '#eab308', true, 4),
    (p_user_id, 'Water', 'expense', 'droplets', '#06b6d4', true, 5),
    (p_user_id, 'Internet', 'expense', 'wifi', '#3b82f6', true, 6),
    (p_user_id, 'Mobile Recharge', 'expense', 'smartphone', '#6366f1', true, 7),
    (p_user_id, 'Transportation', 'expense', 'car', '#0ea5e9', true, 8),
    (p_user_id, 'Fuel', 'expense', 'fuel', '#f59e0b', true, 9),
    (p_user_id, 'Shopping', 'expense', 'shopping-bag', '#ec4899', true, 10),
    (p_user_id, 'Healthcare', 'expense', 'heart-pulse', '#10b981', true, 11),
    (p_user_id, 'Education', 'expense', 'graduation-cap', '#14b8a6', true, 12),
    (p_user_id, 'Entertainment', 'expense', 'film', '#a855f7', true, 13),
    (p_user_id, 'Travel', 'expense', 'plane', '#0284c7', true, 14),
    (p_user_id, 'Insurance', 'expense', 'shield-check', '#0f766e', true, 15),
    (p_user_id, 'EMI', 'expense', 'landmark', '#dc2626', true, 16),
    (p_user_id, 'Personal Care', 'expense', 'sparkles', '#f43f5e', true, 17),
    (p_user_id, 'Household', 'expense', 'sofa', '#64748b', true, 18),
    (p_user_id, 'Gifts', 'expense', 'gift', '#d946ef', true, 19),
    (p_user_id, 'Miscellaneous', 'expense', 'ellipsis', '#475569', true, 20),

    -- Income categories (Module 4)
    (p_user_id, 'Salary', 'income', 'briefcase', '#16a34a', true, 1),
    (p_user_id, 'Business Income', 'income', 'building-2', '#15803d', true, 2),
    (p_user_id, 'Freelance', 'income', 'laptop', '#0d9488', true, 3),
    (p_user_id, 'Interest', 'income', 'percent', '#059669', true, 4),
    (p_user_id, 'Rental Income', 'income', 'key-round', '#22c55e', true, 5),
    (p_user_id, 'Refund', 'income', 'rotate-ccw', '#10b981', true, 6),
    (p_user_id, 'Other Income', 'income', 'plus-circle', '#65a30d', true, 7)
  on conflict do nothing;
end;
$$;

revoke execute on function private.seed_default_categories(uuid) from public, anon, authenticated, service_role;

-- Trigger on auth.users to provision profile and seed default categories
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  perform private.seed_default_categories(new.id);
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated, service_role;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ----------------------------------------------------------------------------
-- Atomic Financial Transaction RPCs (SECURITY INVOKER, RLS enforced)
-- All amounts are integer paise (BIGINT > 0).
-- ----------------------------------------------------------------------------

-- Idempotent record_transaction: safe for offline sync retries using client-generated UUID.
create or replace function public.record_transaction(
  p_id uuid,
  p_account_id uuid,
  p_type text,
  p_amount bigint,
  p_to_account_id uuid default null,
  p_category_id uuid default null,
  p_subcategory_id uuid default null,
  p_merchant text default null,
  p_payment_method text default null,
  p_transaction_date timestamptz default now(),
  p_description text default null,
  p_notes text default null,
  p_attachment_path text default null,
  p_source text default 'manual',
  p_reference_id text default null
)
returns public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_existing public.transactions;
  v_created public.transactions;
  v_first_lock uuid;
  v_second_lock uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Transaction amount must be positive paise' using errcode = '22023';
  end if;

  if p_type not in ('income', 'expense', 'transfer') then
    raise exception 'Invalid transaction type: %', p_type using errcode = '22023';
  end if;

  if p_type = 'transfer' and (p_to_account_id is null or p_to_account_id = p_account_id) then
    raise exception 'Transfer requires a distinct destination account' using errcode = '22023';
  end if;

  if p_type <> 'transfer' and p_to_account_id is not null then
    raise exception 'Only transfers may specify a destination account' using errcode = '22023';
  end if;

  -- Idempotency check for client-generated UUID retries
  select * into v_existing
  from public.transactions
  where id = p_id and user_id = v_user_id;

  if found then
    return v_existing;
  end if;

  if p_category_id is not null then
    perform id from public.categories where id = p_category_id and user_id = v_user_id;
    if not found then
      raise exception 'Category not found or access denied' using errcode = '42501';
    end if;
  end if;

  if p_subcategory_id is not null then
    perform id from public.categories where id = p_subcategory_id and user_id = v_user_id;
    if not found then
      raise exception 'Subcategory not found or access denied' using errcode = '42501';
    end if;
  end if;

  -- Lock owned account(s) in deterministic UUID order to prevent deadlocks
  if p_to_account_id is not null then
    if p_account_id < p_to_account_id then
      v_first_lock := p_account_id;
      v_second_lock := p_to_account_id;
    else
      v_first_lock := p_to_account_id;
      v_second_lock := p_account_id;
    end if;

    perform id from public.accounts where id = v_first_lock and user_id = v_user_id for update;
    if not found then
      raise exception 'Account not found or access denied' using errcode = '42501';
    end if;

    perform id from public.accounts where id = v_second_lock and user_id = v_user_id for update;
    if not found then
      raise exception 'Destination account not found or access denied' using errcode = '42501';
    end if;
  else
    perform id from public.accounts where id = p_account_id and user_id = v_user_id for update;
    if not found then
      raise exception 'Account not found or access denied' using errcode = '42501';
    end if;
  end if;

  insert into public.transactions (
    id, user_id, account_id, to_account_id, category_id, subcategory_id,
    type, amount, merchant, payment_method, transaction_date,
    description, notes, attachment_path, source, reference_id
  )
  values (
    coalesce(p_id, gen_random_uuid()),
    v_user_id,
    p_account_id,
    p_to_account_id,
    p_category_id,
    p_subcategory_id,
    p_type,
    p_amount,
    p_merchant,
    p_payment_method,
    coalesce(p_transaction_date, now()),
    p_description,
    p_notes,
    p_attachment_path,
    coalesce(p_source, 'manual'),
    p_reference_id
  )
  returning * into v_created;

  if p_type = 'income' then
    update public.accounts
      set current_balance = current_balance + p_amount
      where id = p_account_id and user_id = v_user_id;
  elsif p_type = 'expense' then
    update public.accounts
      set current_balance = current_balance - p_amount
      where id = p_account_id and user_id = v_user_id;
  elsif p_type = 'transfer' then
    update public.accounts
      set current_balance = current_balance - p_amount
      where id = p_account_id and user_id = v_user_id;
    update public.accounts
      set current_balance = current_balance + p_amount
      where id = p_to_account_id and user_id = v_user_id;
  end if;

  return v_created;
end;
$$;

-- Atomic update_transaction: reverses previous balance impact and applies new impact
create or replace function public.update_transaction(
  p_id uuid,
  p_account_id uuid,
  p_type text,
  p_amount bigint,
  p_to_account_id uuid default null,
  p_category_id uuid default null,
  p_subcategory_id uuid default null,
  p_merchant text default null,
  p_payment_method text default null,
  p_transaction_date timestamptz default now(),
  p_description text default null,
  p_notes text default null,
  p_attachment_path text default null,
  p_reference_id text default null
)
returns public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_old public.transactions;
  v_updated public.transactions;
  v_lock_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Transaction amount must be positive paise' using errcode = '22023';
  end if;

  if p_type not in ('income', 'expense', 'transfer') then
    raise exception 'Invalid transaction type: %', p_type using errcode = '22023';
  end if;

  if p_type = 'transfer' and (p_to_account_id is null or p_to_account_id = p_account_id) then
    raise exception 'Transfer requires a distinct destination account' using errcode = '22023';
  end if;

  if p_type <> 'transfer' and p_to_account_id is not null then
    raise exception 'Only transfers may specify a destination account' using errcode = '22023';
  end if;

  select * into v_old
  from public.transactions
  where id = p_id and user_id = v_user_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Transaction not found or already deleted' using errcode = 'P0002';
  end if;

  if p_category_id is not null then
    perform id from public.categories where id = p_category_id and user_id = v_user_id;
    if not found then
      raise exception 'Category not found or access denied' using errcode = '42501';
    end if;
  end if;

  if p_subcategory_id is not null then
    perform id from public.categories where id = p_subcategory_id and user_id = v_user_id;
    if not found then
      raise exception 'Subcategory not found or access denied' using errcode = '42501';
    end if;
  end if;

  -- Lock all involved accounts in deterministic order
  for v_lock_id in
    select distinct x.account_uuid
    from unnest(array[v_old.account_id, v_old.to_account_id, p_account_id, p_to_account_id]) as x(account_uuid)
    where x.account_uuid is not null
    order by x.account_uuid
  loop
    perform id from public.accounts where id = v_lock_id and user_id = v_user_id for update;
    if not found then
      raise exception 'Account not found or access denied' using errcode = '42501';
    end if;
  end loop;

  -- Reverse old balance effect
  if v_old.type = 'income' then
    update public.accounts set current_balance = current_balance - v_old.amount
      where id = v_old.account_id and user_id = v_user_id;
  elsif v_old.type = 'expense' then
    update public.accounts set current_balance = current_balance + v_old.amount
      where id = v_old.account_id and user_id = v_user_id;
  elsif v_old.type = 'transfer' then
    update public.accounts set current_balance = current_balance + v_old.amount
      where id = v_old.account_id and user_id = v_user_id;
    update public.accounts set current_balance = current_balance - v_old.amount
      where id = v_old.to_account_id and user_id = v_user_id;
  end if;

  -- Apply new balance effect
  if p_type = 'income' then
    update public.accounts set current_balance = current_balance + p_amount
      where id = p_account_id and user_id = v_user_id;
  elsif p_type = 'expense' then
    update public.accounts set current_balance = current_balance - p_amount
      where id = p_account_id and user_id = v_user_id;
  elsif p_type = 'transfer' then
    update public.accounts set current_balance = current_balance - p_amount
      where id = p_account_id and user_id = v_user_id;
    update public.accounts set current_balance = current_balance + p_amount
      where id = p_to_account_id and user_id = v_user_id;
  end if;

  update public.transactions
  set
    account_id = p_account_id,
    to_account_id = p_to_account_id,
    category_id = p_category_id,
    subcategory_id = p_subcategory_id,
    type = p_type,
    amount = p_amount,
    merchant = p_merchant,
    payment_method = p_payment_method,
    transaction_date = coalesce(p_transaction_date, transaction_date),
    description = p_description,
    notes = p_notes,
    attachment_path = p_attachment_path,
    reference_id = p_reference_id
  where id = p_id and user_id = v_user_id
  returning * into v_updated;

  return v_updated;
end;
$$;

-- Atomic soft-delete_transaction: reverses balance effect once (idempotent on retries)
create or replace function public.delete_transaction(p_id uuid)
returns public.transactions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_old public.transactions;
  v_deleted public.transactions;
  v_lock_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_old
  from public.transactions
  where id = p_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'Transaction not found or access denied' using errcode = 'P0002';
  end if;

  if v_old.deleted_at is not null then
    return v_old;
  end if;

  for v_lock_id in
    select distinct x.account_uuid
    from unnest(array[v_old.account_id, v_old.to_account_id]) as x(account_uuid)
    where x.account_uuid is not null
    order by x.account_uuid
  loop
    perform id from public.accounts where id = v_lock_id and user_id = v_user_id for update;
  end loop;

  if v_old.type = 'income' then
    update public.accounts set current_balance = current_balance - v_old.amount
      where id = v_old.account_id and user_id = v_user_id;
  elsif v_old.type = 'expense' then
    update public.accounts set current_balance = current_balance + v_old.amount
      where id = v_old.account_id and user_id = v_user_id;
  elsif v_old.type = 'transfer' then
    update public.accounts set current_balance = current_balance + v_old.amount
      where id = v_old.account_id and user_id = v_user_id;
    update public.accounts set current_balance = current_balance - v_old.amount
      where id = v_old.to_account_id and user_id = v_user_id;
  end if;

  update public.transactions
  set deleted_at = now()
  where id = p_id and user_id = v_user_id
  returning * into v_deleted;

  return v_deleted;
end;
$$;

revoke execute on function public.record_transaction(
  uuid, uuid, text, bigint, uuid, uuid, uuid, text, text, timestamptz, text, text, text, text, text
) from public, anon;

grant execute on function public.record_transaction(
  uuid, uuid, text, bigint, uuid, uuid, uuid, text, text, timestamptz, text, text, text, text, text
) to authenticated;

revoke execute on function public.update_transaction(
  uuid, uuid, text, bigint, uuid, uuid, uuid, text, text, timestamptz, text, text, text, text
) from public, anon;

grant execute on function public.update_transaction(
  uuid, uuid, text, bigint, uuid, uuid, uuid, text, text, timestamptz, text, text, text, text
) to authenticated;

revoke execute on function public.delete_transaction(uuid) from public, anon;

grant execute on function public.delete_transaction(uuid) to authenticated;
