import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { useSyncStore } from '../store/syncStore';
import type { TransactionFilters } from '../types/domain';
import {
  createAccount,
  listAccounts,
  updateAccount,
  type SaveAccountInput,
} from '../services/repositories/accountsRepo';
import {
  createCategory,
  deleteCategory,
  ensureLocalDefaultCategories,
} from '../services/repositories/categoriesRepo';
import {
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateTransaction,
  type SaveTransactionInput,
} from '../services/repositories/transactionsRepo';
import {
  confirmSmsImport,
  ingestSmsMessages,
  listSmsImports,
  rejectSmsImport,
} from '../services/repositories/smsImportsRepo';
import type { RawSmsMessage } from '../services/sms/smsParser';
import {
  contributeToSavingsGoal,
  createBill,
  createLoan,
  createRecurringTransaction,
  createSavingsGoal,
  deleteBill,
  deleteBudget,
  deleteInvestment,
  deleteLoan,
  deleteSavingsGoal,
  listBills,
  listBudgets,
  listInvestments,
  listLoanPayments,
  listLoans,
  listNotifications,
  listRecurringTransactions,
  listSavingsGoals,
  markBillPaid,
  markNotificationRead,
  recordLoanPayment,
  runRecurringNow,
  saveBudget,
  saveInvestment,
  updateProfileSettings,
} from '../services/repositories/planningRepo';

function useUserId(): string | null {
  return useAuthStore((state) => state.user?.id ?? null);
}

function useNotifyMutation() {
  const queryClient = useQueryClient();
  const userId = useUserId();
  const refreshSnapshot = useSyncStore((s) => s.refreshSnapshot);
  const syncNow = useSyncStore((s) => s.syncNow);

  return async () => {
    await queryClient.invalidateQueries();
    if (userId) {
      await refreshSnapshot(userId);
      void syncNow(userId, () => {
        void queryClient.invalidateQueries();
      });
    }
  };
}

export function useAccounts(includeArchived = true) {
  const userId = useUserId();
  return useQuery({
    queryKey: ['accounts', userId, includeArchived],
    enabled: Boolean(userId),
    queryFn: () => listAccounts(userId!, includeArchived),
  });
}

export function useCategories() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['categories', userId],
    enabled: Boolean(userId),
    queryFn: () => ensureLocalDefaultCategories(userId!),
  });
}

export function useTransactions(filters: TransactionFilters = {}) {
  const userId = useUserId();
  return useQuery({
    queryKey: ['transactions', userId, filters],
    enabled: Boolean(userId),
    queryFn: () => listTransactions(userId!, filters),
  });
}

export function useBudgets() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['budgets', userId],
    enabled: Boolean(userId),
    queryFn: () => listBudgets(userId!),
  });
}

export function useBills() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['bills', userId],
    enabled: Boolean(userId),
    queryFn: () => listBills(userId!),
  });
}

export function useRecurringTransactions() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['recurring', userId],
    enabled: Boolean(userId),
    queryFn: () => listRecurringTransactions(userId!),
  });
}

export function useSavingsGoals() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['savings_goals', userId],
    enabled: Boolean(userId),
    queryFn: () => listSavingsGoals(userId!),
  });
}

export function useLoans() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['loans', userId],
    enabled: Boolean(userId),
    queryFn: () => listLoans(userId!),
  });
}

export function useLoanPayments(loanId: string) {
  const userId = useUserId();
  return useQuery({
    queryKey: ['loan_payments', userId, loanId],
    enabled: Boolean(userId && loanId),
    queryFn: () => listLoanPayments(userId!, loanId),
  });
}

export function useInvestments() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['investments', userId],
    enabled: Boolean(userId),
    queryFn: () => listInvestments(userId!),
  });
}

export function useNotifications() {
  const userId = useUserId();
  return useQuery({
    queryKey: ['notifications', userId],
    enabled: Boolean(userId),
    queryFn: () => listNotifications(userId!),
  });
}

export function useSmsImports(status?: 'pending' | 'confirmed' | 'rejected' | 'duplicate') {
  const userId = useUserId();
  return useQuery({
    queryKey: ['sms_imports', userId, status],
    enabled: Boolean(userId),
    queryFn: () => listSmsImports(userId!, status),
  });
}

export function useFinanceMutations() {
  const userId = useUserId();
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const afterMutation = useNotifyMutation();

  const requireUser = () => {
    if (!userId) throw new Error('Please sign in first');
    return userId;
  };

  return {
    createAccount: useMutation({
      mutationFn: (input: SaveAccountInput) => createAccount(requireUser(), input),
      onSuccess: afterMutation,
    }),
    updateAccount: useMutation({
      mutationFn: ({
        accountId,
        input,
      }: {
        accountId: string;
        input: Partial<SaveAccountInput> & { status?: 'active' | 'archived' };
      }) => updateAccount(requireUser(), accountId, input),
      onSuccess: afterMutation,
    }),
    createCategory: useMutation({
      mutationFn: (input: Parameters<typeof createCategory>[1]) =>
        createCategory(requireUser(), input),
      onSuccess: afterMutation,
    }),
    deleteCategory: useMutation({
      mutationFn: (categoryId: string) => deleteCategory(requireUser(), categoryId),
      onSuccess: afterMutation,
    }),
    createTransaction: useMutation({
      mutationFn: (input: SaveTransactionInput) => createTransaction(requireUser(), input),
      onSuccess: afterMutation,
    }),
    updateTransaction: useMutation({
      mutationFn: ({ id, input }: { id: string; input: SaveTransactionInput }) =>
        updateTransaction(requireUser(), id, input),
      onSuccess: afterMutation,
    }),
    deleteTransaction: useMutation({
      mutationFn: (id: string) => deleteTransaction(requireUser(), id),
      onSuccess: afterMutation,
    }),
    saveBudget: useMutation({
      mutationFn: (input: Parameters<typeof saveBudget>[1]) => saveBudget(requireUser(), input),
      onSuccess: afterMutation,
    }),
    deleteBudget: useMutation({
      mutationFn: (id: string) => deleteBudget(requireUser(), id),
      onSuccess: afterMutation,
    }),
    createBill: useMutation({
      mutationFn: (input: Parameters<typeof createBill>[1]) => createBill(requireUser(), input),
      onSuccess: afterMutation,
    }),
    markBillPaid: useMutation({
      mutationFn: ({ billId, accountId }: { billId: string; accountId: string | null }) =>
        markBillPaid(requireUser(), billId, accountId),
      onSuccess: afterMutation,
    }),
    deleteBill: useMutation({
      mutationFn: (id: string) => deleteBill(requireUser(), id),
      onSuccess: afterMutation,
    }),
    createRecurring: useMutation({
      mutationFn: (input: Parameters<typeof createRecurringTransaction>[1]) =>
        createRecurringTransaction(requireUser(), input),
      onSuccess: afterMutation,
    }),
    runRecurringNow: useMutation({
      mutationFn: (id: string) => runRecurringNow(requireUser(), id),
      onSuccess: afterMutation,
    }),
    createGoal: useMutation({
      mutationFn: (input: Parameters<typeof createSavingsGoal>[1]) =>
        createSavingsGoal(requireUser(), input),
      onSuccess: afterMutation,
    }),
    contributeGoal: useMutation({
      mutationFn: ({ goalId, deltaPaise }: { goalId: string; deltaPaise: number }) =>
        contributeToSavingsGoal(requireUser(), goalId, deltaPaise),
      onSuccess: afterMutation,
    }),
    deleteGoal: useMutation({
      mutationFn: (id: string) => deleteSavingsGoal(requireUser(), id),
      onSuccess: afterMutation,
    }),
    createLoan: useMutation({
      mutationFn: (input: Parameters<typeof createLoan>[1]) => createLoan(requireUser(), input),
      onSuccess: afterMutation,
    }),
    recordLoanPayment: useMutation({
      mutationFn: (input: Parameters<typeof recordLoanPayment>[1]) =>
        recordLoanPayment(requireUser(), input),
      onSuccess: afterMutation,
    }),
    deleteLoan: useMutation({
      mutationFn: (id: string) => deleteLoan(requireUser(), id),
      onSuccess: afterMutation,
    }),
    saveInvestment: useMutation({
      mutationFn: (input: Parameters<typeof saveInvestment>[1]) =>
        saveInvestment(requireUser(), input),
      onSuccess: afterMutation,
    }),
    deleteInvestment: useMutation({
      mutationFn: (id: string) => deleteInvestment(requireUser(), id),
      onSuccess: afterMutation,
    }),
    markNotificationRead: useMutation({
      mutationFn: (id: string) => markNotificationRead(requireUser(), id),
      onSuccess: afterMutation,
    }),
    updateProfile: useMutation({
      mutationFn: async (input: Parameters<typeof updateProfileSettings>[1]) => {
        await updateProfileSettings(requireUser(), input);
        await fetchProfile(requireUser());
      },
      onSuccess: afterMutation,
    }),
    ingestSms: useMutation({
      mutationFn: (messages: readonly RawSmsMessage[]) =>
        ingestSmsMessages(requireUser(), messages),
      onSuccess: afterMutation,
    }),
    confirmSmsImport: useMutation({
      mutationFn: ({
        smsImportId,
        overrides,
      }: {
        smsImportId: string;
        overrides: Parameters<typeof confirmSmsImport>[2];
      }) => confirmSmsImport(requireUser(), smsImportId, overrides),
      onSuccess: afterMutation,
    }),
    rejectSmsImport: useMutation({
      mutationFn: (smsImportId: string) => rejectSmsImport(requireUser(), smsImportId),
      onSuccess: afterMutation,
    }),
  };
}
