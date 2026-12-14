import type { TransactionType } from '../types/domain';

export type RootStackParamList = {
  Splash: undefined;
  AuthLanding: undefined;
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  ClientTabs: undefined;
  Notifications: undefined;
  TransactionForm:
    | {
        transactionId?: string;
        initialType?: TransactionType;
        initialAccountId?: string;
      }
    | undefined;
  TransactionDetail: { transactionId: string };
  AccountForm: { accountId?: string } | undefined;
  AccountDetail: { accountId: string };
  Categories: undefined;
  Budgets: undefined;
  Bills: undefined;
  SavingsGoals: undefined;
  Loans: undefined;
  LoanDetail: { loanId: string };
  Investments: undefined;
  SmsSettings: undefined;
  SmsReview: undefined;
};
