import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import {
  useAccounts,
  useCategories,
  useInvestments,
  useLoans,
  useTransactions,
} from '../../hooks/useFinanceQueries';
import type { DateRangePreset } from '../../types/domain';
import {
  computeCategoryBreakdown,
  computeNetWorth,
  computePeriodTotals,
  getDateRangeBounds,
} from '../../utils/financeMath';
import { formatINR } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import {
  DonutBreakdownChart,
  IncomeExpenseBarChart,
  type MonthlyBarDatum,
} from '../../components/charts/SimpleCharts';
import {
  AnimatedFade,
  AnimatedSection,
  EmptyState,
  ScalePressable,
} from '../../components/common/AnimatedPrimitives';
import InsightsSkeleton from '../../components/skeletons/InsightsSkeleton';
import { exportFinancialPdf, exportTransactionsCsv } from '../../services/exportService';

const PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'last_3_months', label: '3 Months' },
  { value: 'this_year', label: 'This Year' },
];

export default function InsightsReportsScreen() {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const [preset, setPreset] = useState<DateRangePreset>('this_month');
  const [isExporting, setIsExporting] = useState(false);

  const bounds = useMemo(() => getDateRangeBounds(preset), [preset]);
  const { data: accounts = [] } = useAccounts(true);
  const { data: categories = [] } = useCategories();
  const { data: investments = [] } = useInvestments();
  const { data: loans = [] } = useLoans();
  const { data: periodTx = [], isLoading } = useTransactions({
    startIso: bounds.startIso,
    endIso: bounds.endIso,
  });
  const { data: allTx = [] } = useTransactions();

  const netWorth = useMemo(
    () => computeNetWorth(accounts, investments, loans),
    [accounts, investments, loans],
  );
  const periodTotals = useMemo(() => computePeriodTotals(periodTx), [periodTx]);
  const expenseBreakdown = useMemo(
    () => computeCategoryBreakdown(periodTx, categories, 'expense'),
    [periodTx, categories],
  );

  const monthlyTrend = useMemo<MonthlyBarDatum[]>(() => {
    const now = new Date();
    const months: MonthlyBarDatum[] = [];
    for (let offset = 3; offset >= 0; offset -= 1) {
      const ref = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const y = ref.getFullYear();
      const m = ref.getMonth();
      const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
      const label = ref.toLocaleDateString('en-US', { month: 'short' });

      let inc = 0;
      let exp = 0;
      for (const tx of allTx) {
        if (!tx.transaction_date.startsWith(monthKey)) continue;
        if (tx.type === 'income') inc += tx.amount;
        else if (tx.type === 'expense') exp += tx.amount;
      }
      months.push({ label, income: inc, expense: exp });
    }
    return months;
  }, [allTx]);

  const topMerchants = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of periodTx) {
      if (tx.type !== 'expense') continue;
      const key = tx.merchant?.trim() || 'Other';
      map.set(key, (map.get(key) ?? 0) + tx.amount);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [periodTx]);

  if (isLoading && periodTx.length === 0 && accounts.length === 0) {
    return <InsightsSkeleton />;
  }

  const handleExportCsv = async () => {
    try {
      setIsExporting(true);
      await exportTransactionsCsv(periodTx, accounts, categories);
    } catch (e) {
      Alert.alert('Export Error', e instanceof Error ? e.message : 'Unable to export CSV');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setIsExporting(true);
      await exportFinancialPdf({
        title: 'Personal Finance Report',
        periodLabel: bounds.label,
        incomePaise: periodTotals.income,
        expensePaise: periodTotals.expense,
        netSavingsPaise: periodTotals.netSavings,
        transactions: periodTx,
        accounts,
        categories,
      });
    } catch (e) {
      Alert.alert('Export Error', e instanceof Error ? e.message : 'Unable to export PDF');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ScreenWrapper
      title="Insights & Reports"
      subtitle={bounds.label}
      showBackButton={false}
      headerRight={
        <View className="flex-row gap-2">
          <TouchableOpacity
            disabled={isExporting}
            onPress={() => void handleExportCsv()}
            className="bg-white/20 px-3 py-1.5 rounded-full">
            <Text className="text-white text-xs font-semibold">CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={isExporting}
            onPress={() => void handleExportPdf()}
            className="bg-white/20 px-3 py-1.5 rounded-full">
            <Text className="text-white text-xs font-semibold">PDF</Text>
          </TouchableOpacity>
        </View>
      }>
      <AnimatedFade className="px-5 pt-5 gap-5">
        {/* Net Worth Card */}
        <AnimatedSection
          className="rounded-2xl p-5 border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-xs font-semibold uppercase" style={{ color: colors.textMuted }}>
            Net Worth
          </Text>
          <Text className="text-3xl font-bold mt-1" style={{ color: colors.primary }}>
            {formatINR(netWorth.netWorth)}
          </Text>
          <View className="flex-row justify-between mt-3 pt-3 border-t" style={{ borderColor: colors.border }}>
            <Text className="text-xs" style={{ color: colors.income }}>
              Assets: {formatINR(netWorth.assets, { showDecimals: false })}
            </Text>
            <Text className="text-xs" style={{ color: colors.expense }}>
              Liabilities: {formatINR(netWorth.liabilities, { showDecimals: false })}
            </Text>
          </View>
        </AnimatedSection>

        {/* Date Filter Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {PRESETS.map((p) => {
              const active = preset === p.value;
              return (
                <TouchableOpacity
                  key={p.value}
                  onPress={() => setPreset(p.value)}
                  className="px-4 py-2 rounded-full border"
                  style={{
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  }}>
                  <Text
                    className="text-xs font-semibold"
                    style={{ color: active ? '#FFFFFF' : colors.textMuted }}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Income vs Expense Trend */}
        <AnimatedSection
          delay={60}
          className="rounded-2xl p-5 border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-base font-bold mb-3" style={{ color: colors.text }}>
            4-Month Income vs Expense
          </Text>
          <IncomeExpenseBarChart data={monthlyTrend} />
        </AnimatedSection>

        {/* Category Breakdown */}
        {expenseBreakdown.length === 0 ? (
          <EmptyState
            icon="pie-chart-outline"
            title="No Spending Data for Period"
            description="Record expenses to unlock category breakdowns and merchant analytics."
          />
        ) : (
          <AnimatedSection
            delay={120}
            className="rounded-2xl p-5 border"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <Text className="text-base font-bold mb-4" style={{ color: colors.text }}>
              Category Spending
            </Text>
            <DonutBreakdownChart items={expenseBreakdown} totalPaise={periodTotals.expense} />
          </AnimatedSection>
        )}

        {/* Top Merchants */}
        {topMerchants.length > 0 ? (
          <AnimatedSection
            delay={160}
            className="rounded-2xl p-5 border"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <Text className="text-base font-bold mb-3" style={{ color: colors.text }}>
              Top Merchants
            </Text>
            <View className="gap-2.5">
              {topMerchants.map(([merchantName, total]) => (
                <View key={merchantName} className="flex-row justify-between items-center">
                  <Text className="text-sm font-medium" style={{ color: colors.text }}>
                    {merchantName}
                  </Text>
                  <Text className="text-sm font-bold" style={{ color: colors.expense }}>
                    {formatINR(total, { showDecimals: false })}
                  </Text>
                </View>
              ))}
            </View>
          </AnimatedSection>
        ) : null}

        {/* Financial Planning Hub Links */}
        <AnimatedSection delay={200} className="gap-2.5">
          <Text className="text-base font-bold" style={{ color: colors.text }}>
            Planning & Wealth
          </Text>
          {(
            [
              ['Budgets', 'Budgets & Spending Limits', 'pie-chart-outline'],
              ['Bills', 'Bills & Recurring Payments', 'calendar-outline'],
              ['SavingsGoals', 'Savings Goals', 'flag-outline'],
              ['Loans', 'Loans & Liabilities', 'business-outline'],
              ['Investments', 'Investment Portfolio', 'trending-up-outline'],
            ] as const
          ).map(([route, label, icon]) => (
            <ScalePressable
              key={route}
              onPress={() => navigation.navigate(route)}
              className="rounded-2xl p-4 border flex-row items-center justify-between"
              style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
              <View className="flex-row items-center">
                <View
                  className="w-9 h-9 rounded-full items-center justify-center mr-3"
                  style={{ backgroundColor: colors.primarySoft }}>
                  <Ionicons name={icon} size={18} color={colors.primary} />
                </View>
                <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                  {label}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
            </ScalePressable>
          ))}
        </AnimatedSection>
      </AnimatedFade>
    </ScreenWrapper>
  );
}
