import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import {
  useBudgets,
  useCategories,
  useFinanceMutations,
  useTransactions,
} from '../../hooks/useFinanceQueries';
import { computeBudgetProgress, getDateRangeBounds } from '../../utils/financeMath';
import { formatINR, parseRupeesToPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';
import { budgetFormSchema } from '../../schemas/domain';

export default function BudgetsScreen() {
  const colors = useThemeColors();
  const { data: budgets = [] } = useBudgets();
  const { data: categories = [] } = useCategories();

  const thisMonth = useMemo(() => getDateRangeBounds('this_month'), []);
  const lastMonth = useMemo(() => getDateRangeBounds('last_month'), []);
  const { data: thisMonthTx = [] } = useTransactions({
    type: 'expense',
    startIso: thisMonth.startIso,
    endIso: thisMonth.endIso,
  });
  const { data: lastMonthTx = [] } = useTransactions({
    type: 'expense',
    startIso: lastMonth.startIso,
    endIso: lastMonth.endIso,
  });

  const { saveBudget, deleteBudget } = useFinanceMutations();

  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const progressList = useMemo(
    () => computeBudgetProgress(budgets, thisMonthTx, lastMonthTx, categories),
    [budgets, thisMonthTx, lastMonthTx, categories],
  );

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense' && !c.parent_id),
    [categories],
  );

  const handleSave = async () => {
    setError(null);
    let paise = 0;
    try {
      paise = parseRupeesToPaise(limitInput);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enter a valid budget limit');
      return;
    }

    const parsed = budgetFormSchema.safeParse({
      category_id: selectedCategoryId,
      period_type: 'monthly',
      period_start: thisMonth.startIso.slice(0, 10),
      period_end: thisMonth.endIso.slice(0, 10),
      amount_limit_paise: paise,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid budget');
      return;
    }

    try {
      await saveBudget.mutateAsync(parsed.data);
      setLimitInput('');
      setSelectedCategoryId(null);
      setModalVisible(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save budget');
    }
  };

  const handleDelete = (id: string, label: string) => {
    Alert.alert('Delete Budget?', `Remove budget for "${label}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteBudget.mutateAsync(id) },
    ]);
  };

  return (
    <ScreenWrapper
      title="Budgets"
      subtitle="Monthly spending limits & alerts"
      headerRight={
        <TouchableOpacity
          onPress={() => setModalVisible(true)}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="add" size={18} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">Set Budget</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5 gap-3.5">
        {progressList.length === 0 ? (
          <EmptyState
            icon="pie-chart-outline"
            title="No Budgets Configured"
            description="Set an overall monthly budget or category limits to receive alerts at 75%, 90%, and 100%."
            actionLabel="Create Monthly Budget"
            onAction={() => setModalVisible(true)}
          />
        ) : (
          progressList.map((item, idx) => {
            const barColor =
              item.alertLevel === '100'
                ? colors.expense
                : item.alertLevel === '90' || item.alertLevel === '75'
                  ? colors.warning
                  : colors.primary;
            const fillWidth = `${Math.min(100, item.utilizationPct)}%` as const;
            const diffFromPrev = item.spent - item.previousSpent;

            return (
              <AnimatedSection
                key={item.id}
                delay={idx * 40}
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                <View className="flex-row items-center justify-between mb-2">
                  <View className="flex-1 mr-2">
                    <Text className="text-base font-bold" style={{ color: colors.text }}>
                      {item.categoryName}
                    </Text>
                    <Text className="text-xs" style={{ color: colors.textMuted }}>
                      {item.period_start} to {item.period_end}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDelete(item.id, item.categoryName)}>
                    <Ionicons name="trash-outline" size={18} color={colors.textSubtle} />
                  </TouchableOpacity>
                </View>

                <View className="flex-row justify-between items-baseline mb-2">
                  <Text className="text-lg font-bold" style={{ color: barColor }}>
                    {formatINR(item.spent, { showDecimals: false })}
                    <Text className="text-xs font-normal" style={{ color: colors.textMuted }}>
                      {' '}
                      / {formatINR(item.amount_limit, { showDecimals: false })}
                    </Text>
                  </Text>
                  <Text className="text-xs font-bold" style={{ color: barColor }}>
                    {item.utilizationPct}%
                  </Text>
                </View>

                <View
                  className="h-2.5 rounded-full overflow-hidden mb-2.5"
                  style={{ backgroundColor: colors.border }}>
                  <View className="h-full rounded-full" style={{ width: fillWidth, backgroundColor: barColor }} />
                </View>

                <View className="flex-row justify-between">
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    {item.remaining >= 0
                      ? `Remaining: ${formatINR(item.remaining, { showDecimals: false })}`
                      : `Over by ${formatINR(Math.abs(item.remaining), { showDecimals: false })}`}
                  </Text>
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    vs last mo: {diffFromPrev >= 0 ? '+' : ''}
                    {formatINR(diffFromPrev, { showDecimals: false })}
                  </Text>
                </View>
              </AnimatedSection>
            );
          })
        )}
      </View>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="rounded-t-3xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              Set Monthly Budget
            </Text>

            {error ? <Text className="text-red-600 text-xs mb-3">{error}</Text> : null}

            <Text className="text-xs font-semibold uppercase mb-2" style={{ color: colors.textMuted }}>
              Scope
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
              <View className="flex-row gap-2">
                <TouchableOpacity
                  onPress={() => setSelectedCategoryId(null)}
                  className="px-3.5 py-2 rounded-full border"
                  style={{
                    backgroundColor: selectedCategoryId === null ? colors.primary : 'transparent',
                    borderColor: selectedCategoryId === null ? colors.primary : colors.border,
                  }}>
                  <Text
                    className="text-xs font-semibold"
                    style={{ color: selectedCategoryId === null ? '#FFFFFF' : colors.textMuted }}>
                    Overall Monthly
                  </Text>
                </TouchableOpacity>
                {expenseCategories.map((cat) => (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setSelectedCategoryId(cat.id)}
                    className="px-3.5 py-2 rounded-full border"
                    style={{
                      backgroundColor: selectedCategoryId === cat.id ? colors.primary : 'transparent',
                      borderColor: selectedCategoryId === cat.id ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: selectedCategoryId === cat.id ? '#FFFFFF' : colors.textMuted }}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
              Monthly Limit (₹)
            </Text>
            <TextInput
              value={limitInput}
              onChangeText={setLimitInput}
              keyboardType="decimal-pad"
              placeholder="e.g. 40000"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 text-base font-semibold mb-5"
              style={{ borderColor: colors.border, color: colors.text }}
            />

            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setModalVisible(false)}
                className="flex-1 py-3.5 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text className="font-semibold" style={{ color: colors.textMuted }}>
                  Cancel
                </Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleSave()}
                className="flex-1 py-3.5 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Save Budget</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
