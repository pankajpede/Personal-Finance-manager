import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from '@react-navigation/native';
import DashboardSkeleton from '../../../components/skeletons/DashboardSkeleton';
import { SyncStatusBanner } from '../../../components/common/SyncStatusBanner';
import {
  AnimatedFade,
  AnimatedSection,
  EmptyState,
  ScalePressable,
} from '../../../components/common/AnimatedPrimitives';
import {
  DonutBreakdownChart,
  IncomeExpenseBarChart,
  type MonthlyBarDatum,
} from '../../../components/charts/SimpleCharts';
import {
  useAccounts,
  useBills,
  useBudgets,
  useCategories,
  useNotifications,
  useSmsImports,
  useTransactions,
} from '../../../hooks/useFinanceQueries';
import type { DateRangePreset } from '../../../types/domain';
import {
  computeAccountSummary,
  computeBudgetProgress,
  computeCategoryBreakdown,
  computePeriodTotals,
  getDateRangeBounds,
} from '../../../utils/financeMath';
import { formatINR } from '../../../utils/money';
import { useThemeColors } from '../../../theme/colors';

const DATE_PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'last_3_months', label: 'Last 3 months' },
  { value: 'this_year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
];

const ClientDashboard = () => {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();

  const [preset, setPreset] = useState<DateRangePreset>('this_month');
  const [customStartInput, setCustomStartInput] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10),
  );
  const [customEndInput, setCustomEndInput] = useState(new Date().toISOString().slice(0, 10));
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const dateBounds = useMemo(() => {
    if (preset === 'custom') {
      const s = new Date(customStartInput);
      const e = new Date(customEndInput);
      return getDateRangeBounds(
        'custom',
        new Date(),
        Number.isNaN(s.getTime()) ? undefined : s,
        Number.isNaN(e.getTime()) ? undefined : e,
      );
    }
    return getDateRangeBounds(preset);
  }, [preset, customStartInput, customEndInput]);

  const { data: accounts = [], isLoading: loadingAccounts } = useAccounts(false);
  const { data: categories = [] } = useCategories();
  const { data: periodTransactions = [], isLoading: loadingTx } = useTransactions({
    startIso: dateBounds.startIso,
    endIso: dateBounds.endIso,
    search: searchQuery,
  });
  const { data: allTransactions = [] } = useTransactions();
  const { data: budgets = [] } = useBudgets();
  const { data: bills = [] } = useBills();
  const { data: notifications = [] } = useNotifications();
  const { data: pendingSmsImports = [] } = useSmsImports('pending');

  const accountSummary = useMemo(() => computeAccountSummary(accounts), [accounts]);
  const periodTotals = useMemo(
    () => computePeriodTotals(periodTransactions),
    [periodTransactions],
  );
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(periodTransactions, categories, 'expense'),
    [periodTransactions, categories],
  );

  const thisMonthBounds = useMemo(() => getDateRangeBounds('this_month'), []);
  const lastMonthBounds = useMemo(() => getDateRangeBounds('last_month'), []);
  const budgetProgress = useMemo(() => {
    const thisMoExp = allTransactions.filter(
      (t) =>
        t.type === 'expense' &&
        t.transaction_date >= thisMonthBounds.startIso &&
        t.transaction_date <= thisMonthBounds.endIso,
    );
    const lastMoExp = allTransactions.filter(
      (t) =>
        t.type === 'expense' &&
        t.transaction_date >= lastMonthBounds.startIso &&
        t.transaction_date <= lastMonthBounds.endIso,
    );
    return computeBudgetProgress(budgets, thisMoExp, lastMoExp, categories);
  }, [budgets, allTransactions, categories, thisMonthBounds, lastMonthBounds]);

  const monthlyChartData = useMemo<MonthlyBarDatum[]>(() => {
    const now = new Date();
    const list: MonthlyBarDatum[] = [];
    for (let offset = 3; offset >= 0; offset -= 1) {
      const ref = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const monthPrefix = `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, '0')}`;
      let inc = 0;
      let exp = 0;
      for (const tx of allTransactions) {
        if (!tx.transaction_date.startsWith(monthPrefix)) continue;
        if (tx.type === 'income') inc += tx.amount;
        else if (tx.type === 'expense') exp += tx.amount;
      }
      list.push({
        label: ref.toLocaleDateString('en-US', { month: 'short' }),
        income: inc,
        expense: exp,
      });
    }
    return list;
  }, [allTransactions]);

  const upcomingBills = useMemo(
    () => bills.filter((b) => b.status !== 'paid').slice(0, 3),
    [bills],
  );
  const unreadAlerts = useMemo(
    () => notifications.filter((n) => !n.is_read),
    [notifications],
  );

  if (loadingAccounts && loadingTx && accounts.length === 0 && periodTransactions.length === 0) {
    return <DashboardSkeleton />;
  }

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <StatusBar style="light" />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 115 }}
        showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View
          className="pt-[56px] pb-24 rounded-b-[34px] px-5"
          style={{ backgroundColor: '#0A66C2' }}>
          <View className="flex-row justify-between items-center">
            <View className="flex-1 mr-3 bg-white/20 rounded-full flex-row items-center px-4 py-2">
              <Ionicons name="search" size={18} color="white" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search transactions..."
                placeholderTextColor="rgba(255,255,255,0.75)"
                className="flex-1 ml-2 text-white text-sm"
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="white" />
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('Notifications')}
              className="w-10 h-10 rounded-full bg-white/20 items-center justify-center relative">
              <Ionicons name="notifications-outline" size={22} color="white" />
              {unreadAlerts.length > 0 ? (
                <View className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 items-center justify-center">
                  <Text className="text-[10px] font-bold text-white">
                    {unreadAlerts.length > 9 ? '9+' : unreadAlerts.length}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {/* Hero Balance & Cash Flow Card */}
        <AnimatedFade className="-mt-16 mx-5">
          <AnimatedSection
            className="rounded-2xl p-5 border shadow-sm"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <View className="flex-row justify-between items-start">
              <View>
                <Text
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: colors.textMuted }}>
                  Total Available Balance
                </Text>
                <Text className="text-3xl font-bold mt-1" style={{ color: colors.primary }}>
                  {formatINR(accountSummary.totalAvailableBalance)}
                </Text>
              </View>
              <View
                className="px-3 py-1 rounded-full"
                style={{ backgroundColor: colors.primarySoft }}>
                <Text className="text-xs font-bold" style={{ color: colors.primary }}>
                  Saved {periodTotals.savingsPercentage}%
                </Text>
              </View>
            </View>

            <View className="flex-row gap-3 mt-4">
              <View
                className="flex-1 rounded-xl p-3"
                style={{ backgroundColor: colors.incomeSoft }}>
                <Text className="text-[11px] font-semibold" style={{ color: colors.income }}>
                  Income ({dateBounds.label})
                </Text>
                <Text className="text-base font-bold mt-0.5" style={{ color: colors.income }}>
                  +{formatINR(periodTotals.income, { showDecimals: false })}
                </Text>
              </View>

              <View
                className="flex-1 rounded-xl p-3"
                style={{ backgroundColor: colors.expenseSoft }}>
                <Text className="text-[11px] font-semibold" style={{ color: colors.expense }}>
                  Expenses ({dateBounds.label})
                </Text>
                <Text className="text-base font-bold mt-0.5" style={{ color: colors.expense }}>
                  -{formatINR(periodTotals.expense, { showDecimals: false })}
                </Text>
              </View>
            </View>

            <View
              className="flex-row justify-between items-center mt-3 pt-3 border-t"
              style={{ borderColor: colors.border }}>
              <Text className="text-xs font-medium" style={{ color: colors.textMuted }}>
                Net Savings
              </Text>
              <Text
                className="text-sm font-bold"
                style={{
                  color: periodTotals.netSavings >= 0 ? colors.income : colors.expense,
                }}>
                {formatINR(periodTotals.netSavings)}
              </Text>
            </View>
          </AnimatedSection>
        </AnimatedFade>

        <View className="mt-2">
          <SyncStatusBanner />
        </View>

        {/* Date Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
          className="mt-3 mb-4">
          {DATE_PRESETS.map((item) => {
            const active = preset === item.value;
            return (
              <TouchableOpacity
                key={item.value}
                onPress={() => {
                  if (item.value === 'custom') {
                    setCustomModalOpen(true);
                  } else {
                    setPreset(item.value);
                  }
                }}
                className="px-4 py-2 rounded-full border"
                style={{
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                }}>
                <Text
                  className="text-xs font-semibold"
                  style={{ color: active ? '#FFFFFF' : colors.textMuted }}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View className="px-5 gap-5">
          {/* Pending SMS Review Alert */}
          {pendingSmsImports.length > 0 ? (
            <AnimatedSection delay={20}>
              <ScalePressable
                onPress={() => navigation.navigate('SmsReview')}
                className="rounded-2xl p-4 border flex-row items-center justify-between"
                style={{ backgroundColor: colors.primarySoft, borderColor: colors.primary }}>
                <View className="flex-row items-center flex-1 mr-2">
                  <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
                  <View className="ml-2.5 flex-1">
                    <Text className="text-xs font-bold" style={{ color: colors.primary }}>
                      {pendingSmsImports.length} Bank SMS Transaction(s) to Review
                    </Text>
                    <Text className="text-[11px]" style={{ color: colors.textMuted }}>
                      Tap to confirm, edit, or reject detected alerts
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.primary} />
              </ScalePressable>
            </AnimatedSection>
          ) : null}

          {/* Financial Alerts */}
          {unreadAlerts.length > 0 ? (
            <AnimatedSection delay={40}>
              <ScalePressable
                onPress={() => navigation.navigate('Notifications')}
                className="rounded-2xl p-4 border flex-row items-center justify-between"
                style={{ backgroundColor: colors.warningSoft, borderColor: colors.warning }}>
                <View className="flex-row items-center flex-1 mr-2">
                  <Ionicons name="alert-circle-outline" size={20} color={colors.warning} />
                  <View className="ml-2.5 flex-1">
                    <Text className="text-xs font-bold" style={{ color: colors.text }}>
                      {unreadAlerts[0].title}
                    </Text>
                    <Text className="text-[11px]" style={{ color: colors.textMuted }} numberOfLines={1}>
                      {unreadAlerts[0].body}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </ScalePressable>
            </AnimatedSection>
          ) : null}

          {/* Account-wise Balances */}
          <AnimatedSection delay={60}>
            <View className="flex-row justify-between items-center mb-2.5">
              <Text className="text-base font-bold" style={{ color: colors.text }}>
                Accounts
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('AccountForm')}>
                <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                  + Add Account
                </Text>
              </TouchableOpacity>
            </View>
            {accounts.length === 0 ? (
              <EmptyState
                icon="wallet-outline"
                title="Add Your First Account"
                description="Add a bank account, cash wallet, or UPI card to start recording finances."
                actionLabel="Add Account"
                onAction={() => navigation.navigate('AccountForm')}
              />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-3">
                  {accounts.map((acc) => (
                    <ScalePressable
                      key={acc.id}
                      onPress={() => navigation.navigate('AccountDetail', { accountId: acc.id })}
                      className="w-44 rounded-2xl p-4 border"
                      style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                      <Text
                        className="text-xs font-medium"
                        style={{ color: colors.textMuted }}
                        numberOfLines={1}>
                        {acc.nickname || acc.name}
                      </Text>
                      <Text className="text-lg font-bold mt-1" style={{ color: colors.text }}>
                        {formatINR(acc.current_balance, { showDecimals: false })}
                      </Text>
                      <Text className="text-[11px] mt-1 capitalize" style={{ color: colors.textSubtle }}>
                        {acc.type.replace('_', ' ')}
                        {acc.last_four ? ` · ••${acc.last_four}` : ''}
                      </Text>
                    </ScalePressable>
                  ))}
                </View>
              </ScrollView>
            )}
          </AnimatedSection>

          {/* Budget Utilisation */}
          <AnimatedSection
            delay={90}
            className="rounded-2xl p-4 border"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <View className="flex-row justify-between items-center mb-3">
              <Text className="text-base font-bold" style={{ color: colors.text }}>
                Budget Utilisation
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Budgets')}>
                <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                  Manage
                </Text>
              </TouchableOpacity>
            </View>
            {budgetProgress.length === 0 ? (
              <Text className="text-xs" style={{ color: colors.textMuted }}>
                No monthly budgets set yet. Tap Manage to create one.
              </Text>
            ) : (
              <View className="gap-3">
                {budgetProgress.slice(0, 3).map((b) => {
                  const barColor =
                    b.alertLevel === '100'
                      ? colors.expense
                      : b.alertLevel === '90' || b.alertLevel === '75'
                        ? colors.warning
                        : colors.primary;
                  return (
                    <View key={b.id}>
                      <View className="flex-row justify-between mb-1">
                        <Text className="text-xs font-semibold" style={{ color: colors.text }}>
                          {b.categoryName}
                        </Text>
                        <Text className="text-xs font-bold" style={{ color: barColor }}>
                          {b.utilizationPct}% ({formatINR(b.spent, { showDecimals: false })} /{' '}
                          {formatINR(b.amount_limit, { showDecimals: false })})
                        </Text>
                      </View>
                      <View
                        className="h-2 rounded-full overflow-hidden"
                        style={{ backgroundColor: colors.border }}>
                        <View
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, b.utilizationPct)}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </AnimatedSection>

          {/* Monthly Chart */}
          <AnimatedSection
            delay={120}
            className="rounded-2xl p-4 border"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <Text className="text-base font-bold mb-3" style={{ color: colors.text }}>
              Monthly Income & Expenses
            </Text>
            <IncomeExpenseBarChart data={monthlyChartData} />
          </AnimatedSection>

          {/* Category-wise Distribution */}
          {categoryBreakdown.length > 0 ? (
            <AnimatedSection
              delay={140}
              className="rounded-2xl p-4 border"
              style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
              <Text className="text-base font-bold mb-3" style={{ color: colors.text }}>
                Category Spending ({dateBounds.label})
              </Text>
              <DonutBreakdownChart items={categoryBreakdown} totalPaise={periodTotals.expense} />
            </AnimatedSection>
          ) : null}

          {/* Upcoming Bills */}
          <AnimatedSection
            delay={160}
            className="rounded-2xl p-4 border"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <View className="flex-row justify-between items-center mb-2.5">
              <Text className="text-base font-bold" style={{ color: colors.text }}>
                Upcoming Bills
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Bills')}>
                <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                  View All
                </Text>
              </TouchableOpacity>
            </View>
            {upcomingBills.length === 0 ? (
              <Text className="text-xs" style={{ color: colors.textMuted }}>
                No unpaid bills due. Tap View All to add bills or EMIs.
              </Text>
            ) : (
              <View className="gap-2">
                {upcomingBills.map((bill) => (
                  <View key={bill.id} className="flex-row justify-between items-center py-1">
                    <View>
                      <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                        {bill.title}
                      </Text>
                      <Text className="text-[11px]" style={{ color: colors.textMuted }}>
                        Due {bill.due_date}
                      </Text>
                    </View>
                    <Text className="text-sm font-bold" style={{ color: colors.expense }}>
                      {formatINR(bill.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </AnimatedSection>

          {/* Recent Transactions */}
          <AnimatedSection delay={180}>
            <View className="flex-row justify-between items-center mb-2.5">
              <Text className="text-base font-bold" style={{ color: colors.text }}>
                Recent Transactions
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Activity')}>
                <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                  See All
                </Text>
              </TouchableOpacity>
            </View>
            {periodTransactions.length === 0 ? (
              <EmptyState
                icon="receipt-outline"
                title="No Transactions in Range"
                description="Tap + below to record your first expense, income, or transfer."
                actionLabel="Record Transaction"
                onAction={() => navigation.navigate('TransactionForm')}
              />
            ) : (
              <View
                className="rounded-2xl border overflow-hidden"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                {periodTransactions.slice(0, 6).map((tx) => {
                  const color =
                    tx.type === 'income'
                      ? colors.income
                      : tx.type === 'expense'
                        ? colors.expense
                        : colors.transfer;
                  const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
                  return (
                    <TouchableOpacity
                      key={tx.id}
                      onPress={() =>
                        navigation.navigate('TransactionDetail', { transactionId: tx.id })
                      }
                      className="flex-row items-center justify-between px-4 py-3 border-b"
                      style={{ borderColor: colors.border }}>
                      <View className="flex-1 mr-3">
                        <Text
                          className="text-sm font-semibold"
                          style={{ color: colors.text }}
                          numberOfLines={1}>
                          {tx.merchant || tx.description || tx.type}
                        </Text>
                        <Text className="text-[11px]" style={{ color: colors.textMuted }}>
                          {tx.transaction_date.slice(0, 10)} · {tx.type}
                        </Text>
                      </View>
                      <Text className="text-sm font-bold" style={{ color }}>
                        {sign}
                        {formatINR(tx.amount)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </AnimatedSection>
        </View>
      </ScrollView>

      {/* Custom Date Range Modal */}
      <Modal visible={customModalOpen} transparent animationType="fade">
        <View className="flex-1 justify-center bg-black/50 px-6">
          <View className="rounded-2xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              Custom Date Range
            </Text>
            <Text className="text-xs font-semibold mb-1" style={{ color: colors.textMuted }}>
              Start Date (YYYY-MM-DD)
            </Text>
            <TextInput
              value={customStartInput}
              onChangeText={setCustomStartInput}
              className="rounded-xl border px-4 py-2.5 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <Text className="text-xs font-semibold mb-1" style={{ color: colors.textMuted }}>
              End Date (YYYY-MM-DD)
            </Text>
            <TextInput
              value={customEndInput}
              onChangeText={setCustomEndInput}
              className="rounded-xl border px-4 py-2.5 mb-5"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setCustomModalOpen(false)}
                className="flex-1 py-3 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => {
                  setPreset('custom');
                  setCustomModalOpen(false);
                }}
                className="flex-1 py-3 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Apply</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

export default ClientDashboard;
