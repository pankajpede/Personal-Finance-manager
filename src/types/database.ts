export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      accounts: {
        Row: {
          bank_name: string | null;
          color: string | null;
          created_at: string;
          currency: string;
          current_balance: number;
          icon: string | null;
          id: string;
          last_four: string | null;
          name: string;
          nickname: string | null;
          opening_balance: number;
          status: string;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bank_name?: string | null;
          color?: string | null;
          created_at?: string;
          currency?: string;
          current_balance?: number;
          icon?: string | null;
          id?: string;
          last_four?: string | null;
          name: string;
          nickname?: string | null;
          opening_balance?: number;
          status?: string;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          bank_name?: string | null;
          color?: string | null;
          created_at?: string;
          currency?: string;
          current_balance?: number;
          icon?: string | null;
          id?: string;
          last_four?: string | null;
          name?: string;
          nickname?: string | null;
          opening_balance?: number;
          status?: string;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      bills: {
        Row: {
          account_id: string | null;
          amount: number;
          biller_name: string | null;
          category_id: string | null;
          created_at: string;
          due_date: string;
          frequency: string;
          id: string;
          notes: string | null;
          paid_at: string | null;
          paid_transaction_id: string | null;
          recurring_transaction_id: string | null;
          reminder_days_before: number;
          status: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          amount: number;
          biller_name?: string | null;
          category_id?: string | null;
          created_at?: string;
          due_date: string;
          frequency?: string;
          id?: string;
          notes?: string | null;
          paid_at?: string | null;
          paid_transaction_id?: string | null;
          recurring_transaction_id?: string | null;
          reminder_days_before?: number;
          status?: string;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string | null;
          amount?: number;
          biller_name?: string | null;
          category_id?: string | null;
          created_at?: string;
          due_date?: string;
          frequency?: string;
          id?: string;
          notes?: string | null;
          paid_at?: string | null;
          paid_transaction_id?: string | null;
          recurring_transaction_id?: string | null;
          reminder_days_before?: number;
          status?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bills_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_paid_transaction_id_fkey';
            columns: ['paid_transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'bills_recurring_transaction_id_fkey';
            columns: ['recurring_transaction_id'];
            isOneToOne: false;
            referencedRelation: 'recurring_transactions';
            referencedColumns: ['id'];
          },
        ];
      };
      budgets: {
        Row: {
          alert_100_sent: boolean;
          alert_75_sent: boolean;
          alert_90_sent: boolean;
          amount_limit: number;
          category_id: string | null;
          created_at: string;
          id: string;
          period_end: string;
          period_start: string;
          period_type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          alert_100_sent?: boolean;
          alert_75_sent?: boolean;
          alert_90_sent?: boolean;
          amount_limit: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          period_end: string;
          period_start: string;
          period_type?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          alert_100_sent?: boolean;
          alert_75_sent?: boolean;
          alert_90_sent?: boolean;
          amount_limit?: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          period_end?: string;
          period_start?: string;
          period_type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'budgets_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      categories: {
        Row: {
          color: string;
          created_at: string;
          icon: string;
          id: string;
          is_archived: boolean;
          is_default: boolean;
          name: string;
          parent_id: string | null;
          sort_order: number;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          is_archived?: boolean;
          is_default?: boolean;
          name: string;
          parent_id?: string | null;
          sort_order?: number;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          is_archived?: boolean;
          is_default?: boolean;
          name?: string;
          parent_id?: string | null;
          sort_order?: number;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      investments: {
        Row: {
          account_id: string | null;
          created_at: string;
          current_value: number;
          id: string;
          institution: string | null;
          invested_amount: number;
          maturity_date: string | null;
          name: string;
          notes: string | null;
          purchase_date: string | null;
          type: string;
          units_micro: number | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          created_at?: string;
          current_value?: number;
          id?: string;
          institution?: string | null;
          invested_amount?: number;
          maturity_date?: string | null;
          name: string;
          notes?: string | null;
          purchase_date?: string | null;
          type: string;
          units_micro?: number | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string | null;
          created_at?: string;
          current_value?: number;
          id?: string;
          institution?: string | null;
          invested_amount?: number;
          maturity_date?: string | null;
          name?: string;
          notes?: string | null;
          purchase_date?: string | null;
          type?: string;
          units_micro?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'investments_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      loan_payments: {
        Row: {
          account_id: string | null;
          amount: number;
          created_at: string;
          id: string;
          interest_component: number;
          loan_id: string;
          notes: string | null;
          payment_date: string;
          principal_component: number;
          transaction_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          amount: number;
          created_at?: string;
          id?: string;
          interest_component?: number;
          loan_id: string;
          notes?: string | null;
          payment_date: string;
          principal_component?: number;
          transaction_id?: string | null;
          user_id: string;
        };
        Update: {
          account_id?: string | null;
          amount?: number;
          created_at?: string;
          id?: string;
          interest_component?: number;
          loan_id?: string;
          notes?: string | null;
          payment_date?: string;
          principal_component?: number;
          transaction_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'loan_payments_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'loan_payments_loan_id_fkey';
            columns: ['loan_id'];
            isOneToOne: false;
            referencedRelation: 'loans';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'loan_payments_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
        ];
      };
      loans: {
        Row: {
          account_id: string | null;
          created_at: string;
          emi_amount: number;
          end_date: string | null;
          id: string;
          interest_rate_bps: number;
          lender_name: string | null;
          loan_type: string;
          name: string;
          next_emi_date: string | null;
          notes: string | null;
          outstanding_principal: number;
          principal_amount: number;
          start_date: string | null;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          created_at?: string;
          emi_amount?: number;
          end_date?: string | null;
          id?: string;
          interest_rate_bps?: number;
          lender_name?: string | null;
          loan_type: string;
          name: string;
          next_emi_date?: string | null;
          notes?: string | null;
          outstanding_principal: number;
          principal_amount: number;
          start_date?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string | null;
          created_at?: string;
          emi_amount?: number;
          end_date?: string | null;
          id?: string;
          interest_rate_bps?: number;
          lender_name?: string | null;
          loan_type?: string;
          name?: string;
          next_emi_date?: string | null;
          notes?: string | null;
          outstanding_principal?: number;
          principal_amount?: number;
          start_date?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'loans_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          data: NonNullable<Json>;
          id: string;
          is_read: boolean;
          read_at: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          is_read?: boolean;
          read_at?: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          data?: NonNullable<Json>;
          id?: string;
          is_read?: boolean;
          read_at?: string | null;
          title?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          budget_alert_thresholds: number[];
          created_at: string;
          currency: string;
          date_format: string;
          email: string | null;
          full_name: string | null;
          id: string;
          notifications_enabled: boolean;
          sms_detection_enabled: boolean;
          theme_preference: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          budget_alert_thresholds?: number[];
          created_at?: string;
          currency?: string;
          date_format?: string;
          email?: string | null;
          full_name?: string | null;
          id: string;
          notifications_enabled?: boolean;
          sms_detection_enabled?: boolean;
          theme_preference?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          budget_alert_thresholds?: number[];
          created_at?: string;
          currency?: string;
          date_format?: string;
          email?: string | null;
          full_name?: string | null;
          id?: string;
          notifications_enabled?: boolean;
          sms_detection_enabled?: boolean;
          theme_preference?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      recurring_transactions: {
        Row: {
          account_id: string;
          amount: number;
          auto_create: boolean;
          category_id: string | null;
          created_at: string;
          end_date: string | null;
          frequency: string;
          id: string;
          is_active: boolean;
          last_run_at: string | null;
          next_run_date: string;
          notes: string | null;
          start_date: string;
          title: string;
          to_account_id: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount: number;
          auto_create?: boolean;
          category_id?: string | null;
          created_at?: string;
          end_date?: string | null;
          frequency: string;
          id?: string;
          is_active?: boolean;
          last_run_at?: string | null;
          next_run_date: string;
          notes?: string | null;
          start_date: string;
          title: string;
          to_account_id?: string | null;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string;
          amount?: number;
          auto_create?: boolean;
          category_id?: string | null;
          created_at?: string;
          end_date?: string | null;
          frequency?: string;
          id?: string;
          is_active?: boolean;
          last_run_at?: string | null;
          next_run_date?: string;
          notes?: string | null;
          start_date?: string;
          title?: string;
          to_account_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recurring_transactions_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recurring_transactions_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'recurring_transactions_to_account_id_fkey';
            columns: ['to_account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      savings_goals: {
        Row: {
          account_id: string | null;
          category: string | null;
          color: string | null;
          created_at: string;
          current_amount: number;
          icon: string | null;
          id: string;
          name: string;
          notes: string | null;
          status: string;
          target_amount: number;
          target_date: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id?: string | null;
          category?: string | null;
          color?: string | null;
          created_at?: string;
          current_amount?: number;
          icon?: string | null;
          id?: string;
          name: string;
          notes?: string | null;
          status?: string;
          target_amount: number;
          target_date?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string | null;
          category?: string | null;
          color?: string | null;
          created_at?: string;
          current_amount?: number;
          icon?: string | null;
          id?: string;
          name?: string;
          notes?: string | null;
          status?: string;
          target_amount?: number;
          target_date?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'savings_goals_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      sms_imports: {
        Row: {
          account_last_four: string | null;
          amount: number | null;
          available_balance: number | null;
          created_at: string;
          detected_type: string;
          id: string;
          matched_account_id: string | null;
          merchant: string | null;
          message_fingerprint: string;
          message_timestamp: string;
          payment_method: string | null;
          reference_id: string | null;
          sender: string;
          status: string;
          suggested_category_id: string | null;
          transaction_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_last_four?: string | null;
          amount?: number | null;
          available_balance?: number | null;
          created_at?: string;
          detected_type: string;
          id?: string;
          matched_account_id?: string | null;
          merchant?: string | null;
          message_fingerprint: string;
          message_timestamp: string;
          payment_method?: string | null;
          reference_id?: string | null;
          sender: string;
          status?: string;
          suggested_category_id?: string | null;
          transaction_id?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_last_four?: string | null;
          amount?: number | null;
          available_balance?: number | null;
          created_at?: string;
          detected_type?: string;
          id?: string;
          matched_account_id?: string | null;
          merchant?: string | null;
          message_fingerprint?: string;
          message_timestamp?: string;
          payment_method?: string | null;
          reference_id?: string | null;
          sender?: string;
          status?: string;
          suggested_category_id?: string | null;
          transaction_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sms_imports_matched_account_id_fkey';
            columns: ['matched_account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sms_imports_suggested_category_id_fkey';
            columns: ['suggested_category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sms_imports_transaction_id_fkey';
            columns: ['transaction_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id'];
          },
        ];
      };
      transactions: {
        Row: {
          account_id: string;
          amount: number;
          attachment_path: string | null;
          category_id: string | null;
          created_at: string;
          deleted_at: string | null;
          description: string | null;
          id: string;
          merchant: string | null;
          notes: string | null;
          payment_method: string | null;
          reference_id: string | null;
          source: string;
          subcategory_id: string | null;
          to_account_id: string | null;
          transaction_date: string;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount: number;
          attachment_path?: string | null;
          category_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          description?: string | null;
          id?: string;
          merchant?: string | null;
          notes?: string | null;
          payment_method?: string | null;
          reference_id?: string | null;
          source?: string;
          subcategory_id?: string | null;
          to_account_id?: string | null;
          transaction_date?: string;
          type: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          account_id?: string;
          amount?: number;
          attachment_path?: string | null;
          category_id?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          description?: string | null;
          id?: string;
          merchant?: string | null;
          notes?: string | null;
          payment_method?: string | null;
          reference_id?: string | null;
          source?: string;
          subcategory_id?: string | null;
          to_account_id?: string | null;
          transaction_date?: string;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'transactions_account_id_fkey';
            columns: ['account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'transactions_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'transactions_subcategory_id_fkey';
            columns: ['subcategory_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'transactions_to_account_id_fkey';
            columns: ['to_account_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      delete_transaction: {
        Args: { p_id: string };
        Returns: Database['public']['Tables']['transactions']['Row'];
      };
      record_transaction: {
        Args: {
          p_account_id: string;
          p_amount: number;
          p_attachment_path?: string;
          p_category_id?: string;
          p_description?: string;
          p_id: string;
          p_merchant?: string;
          p_notes?: string;
          p_payment_method?: string;
          p_reference_id?: string;
          p_source?: string;
          p_subcategory_id?: string;
          p_to_account_id?: string;
          p_transaction_date?: string;
          p_type: string;
        };
        Returns: Database['public']['Tables']['transactions']['Row'];
      };
      update_transaction: {
        Args: {
          p_account_id: string;
          p_amount: number;
          p_attachment_path?: string;
          p_category_id?: string;
          p_description?: string;
          p_id: string;
          p_merchant?: string;
          p_notes?: string;
          p_payment_method?: string;
          p_reference_id?: string;
          p_subcategory_id?: string;
          p_to_account_id?: string;
          p_transaction_date?: string;
          p_type: string;
        };
        Returns: Database['public']['Tables']['transactions']['Row'];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];
