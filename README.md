# Personal Finance Manager

Offline-first Personal Finance Management Android application built with Expo SDK 54, React Native 0.81, TypeScript, NativeWind (Tailwind CSS), Expo SQLite, and Supabase.

## Architecture Overview

1. **Supabase Integration & DB (`supabase/migrations/`, `src/services/supabase/`)**
   - 13 PostgreSQL tables with strict Row Level Security (RLS), foreign-key indexes, and `BIGINT` integer-paise amounts.
   - Automatic `profiles` creation and default INR category seeding (`20` expense + `7` income categories) on user sign-up.
   - Atomic `record_transaction`, `update_transaction`, and `delete_transaction` RPCs.
   - Encrypted session persistence via `expo-secure-store`.

2. **Offline Persistence & Sync (`src/services/sqlite/`, `src/services/sync/`)**
   - Local SQLite schema with WAL mode and an ordered `sync_queue` outbox.
   - Device-generated UUIDs (`expo-crypto`) and connectivity detection (`expo-network`).
   - Bidirectional push/pull sync with exponential retry backoff and `server_updated_at` conflict protection.

3. **Business Logic & Domain Modules (`src/features/`, `src/utils/financeMath.ts`)**
   - Pure integer-paise math (no floating-point arithmetic for monetary totals).
   - Dashboard, Transactions (Income, Expense, Transfer + duplicate detection + receipt upload), Accounts & Wallets, Categories & Subcategories, Budgets (75%/90%/100% alerts), Bills & Recurring Payments, Reports (CSV & PDF export), Savings Goals, Loans & Liabilities, Investments, and Profile & Settings.

4. **Quick-Add FAB (`src/components/common/QuickAddFab.tsx`)**
   - Animated speed-dial FAB over the 5-tab bar (`Home`, `Activity`, `Accounts`, `Insights`, `Profile`) for Expense, Income, and Transfer Money.

5. **Android SMS Detection (`modules/android-sms-reader/`, `src/services/sms/`, `src/features/sms-import/`)**
   - Modular Expo Kotlin module (`READ_SMS`, `RECEIVE_SMS`) with config plugin (`plugins/withAndroidSmsPermissions.js`).
   - Local-only filtering (ignores OTPs, promos, and personal phone senders), SHA-256 fingerprint deduplication, and user review queue before saving transactions.

## Setup & Running

1. **Install dependencies:**
   ```powershell
   npm install
   ```

2. **Environment variables:**
   Copy `.env.example` to `.env` and fill in your Supabase project values:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

3. **Apply Supabase migrations:**
   Run the SQL files in `supabase/migrations/` in order via Supabase CLI (`supabase db push`) or the Supabase Dashboard SQL Editor.

4. **Verify types, lint, and domain tests:**
   ```powershell
   npm run check-types
   npm run lint
   ```

5. **Run on Android (Dev Client required for native SQLite & SMS modules):**
   ```powershell
   npx expo prebuild --platform android
   npm run android
   ```
