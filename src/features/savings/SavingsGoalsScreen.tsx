import React, { useState } from 'react';
import { Alert, Modal, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { useFinanceMutations, useSavingsGoals } from '../../hooks/useFinanceQueries';
import { savingsGoalFormSchema } from '../../schemas/domain';
import { calculatePercentage, formatINR, parseRupeesToPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';

export default function SavingsGoalsScreen() {
  const colors = useThemeColors();
  const { data: goals = [] } = useSavingsGoals();
  const { createGoal, contributeGoal, deleteGoal } = useFinanceMutations();

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [currentInput, setCurrentInput] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [contributeGoalId, setContributeGoalId] = useState<string | null>(null);
  const [contributionInput, setContributionInput] = useState('');

  const handleCreate = async () => {
    setError(null);
    let targetPaise = 0;
    let currentPaise = 0;
    try {
      targetPaise = parseRupeesToPaise(targetInput);
      currentPaise = parseRupeesToPaise(currentInput || '0');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enter valid amounts');
      return;
    }

    const parsed = savingsGoalFormSchema.safeParse({
      name,
      target_amount_paise: targetPaise,
      current_amount_paise: currentPaise,
      target_date: targetDate.trim() || null,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid goal');
      return;
    }

    await createGoal.mutateAsync(parsed.data);
    setName('');
    setTargetInput('');
    setCurrentInput('0');
    setTargetDate('');
    setCreateOpen(false);
  };

  const handleContribute = async () => {
    if (!contributeGoalId) return;
    try {
      const paise = parseRupeesToPaise(contributionInput);
      await contributeGoal.mutateAsync({ goalId: contributeGoalId, deltaPaise: paise });
      setContributeGoalId(null);
      setContributionInput('');
    } catch (e) {
      Alert.alert('Invalid Amount', e instanceof Error ? e.message : 'Enter a valid amount');
    }
  };

  return (
    <ScreenWrapper
      title="Savings Goals"
      subtitle={`${goals.length} goal(s)`}
      headerRight={
        <TouchableOpacity
          onPress={() => setCreateOpen(true)}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="add" size={18} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">New Goal</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5 gap-3.5">
        {goals.length === 0 ? (
          <EmptyState
            icon="flag-outline"
            title="No Savings Goals Yet"
            description="Create targets for your Emergency Fund, Vacation, Home Purchase, or Education."
            actionLabel="Create Savings Goal"
            onAction={() => setCreateOpen(true)}
          />
        ) : (
          goals.map((goal, idx) => {
            const pct = calculatePercentage(goal.current_amount, goal.target_amount);
            const isComplete = goal.current_amount >= goal.target_amount;
            return (
              <AnimatedSection
                key={goal.id}
                delay={idx * 40}
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                <View className="flex-row items-center justify-between mb-2">
                  <View className="flex-1 mr-2">
                    <Text className="text-base font-bold" style={{ color: colors.text }}>
                      {goal.name}
                    </Text>
                    <Text className="text-xs" style={{ color: colors.textMuted }}>
                      {goal.target_date ? `Target: ${goal.target_date}` : 'No target date'}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => void deleteGoal.mutateAsync(goal.id)}>
                    <Ionicons name="trash-outline" size={18} color={colors.textSubtle} />
                  </TouchableOpacity>
                </View>

                <View className="flex-row justify-between items-baseline mb-2">
                  <Text className="text-base font-bold" style={{ color: isComplete ? colors.income : colors.primary }}>
                    {formatINR(goal.current_amount, { showDecimals: false })}
                    <Text className="text-xs font-normal" style={{ color: colors.textMuted }}>
                      {' '}
                      / {formatINR(goal.target_amount, { showDecimals: false })}
                    </Text>
                  </Text>
                  <Text className="text-xs font-bold" style={{ color: isComplete ? colors.income : colors.primary }}>
                    {Math.min(100, pct)}%
                  </Text>
                </View>

                <View
                  className="h-2.5 rounded-full overflow-hidden mb-3"
                  style={{ backgroundColor: colors.border }}>
                  <View
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, pct)}%`,
                      backgroundColor: isComplete ? colors.income : colors.primary,
                    }}
                  />
                </View>

                <ScalePressable
                  onPress={() => setContributeGoalId(goal.id)}
                  className="py-2 rounded-xl items-center"
                  style={{ backgroundColor: colors.primarySoft }}>
                  <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                    + Add Contribution
                  </Text>
                </ScalePressable>
              </AnimatedSection>
            );
          })
        )}
      </View>

      {/* Create Goal Modal */}
      <Modal visible={createOpen} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="rounded-t-3xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              New Savings Goal
            </Text>
            {error ? <Text className="text-red-600 text-xs mb-3">{error}</Text> : null}
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Goal name (e.g. Emergency Fund)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <TextInput
              value={targetInput}
              onChangeText={setTargetInput}
              keyboardType="decimal-pad"
              placeholder="Target amount (₹)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <TextInput
              value={currentInput}
              onChangeText={setCurrentInput}
              keyboardType="decimal-pad"
              placeholder="Already saved (₹)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <TextInput
              value={targetDate}
              onChangeText={setTargetDate}
              placeholder="Target date YYYY-MM-DD (optional)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-5"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setCreateOpen(false)}
                className="flex-1 py-3.5 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleCreate()}
                className="flex-1 py-3.5 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Create</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Contribution Modal */}
      <Modal visible={Boolean(contributeGoalId)} transparent animationType="fade">
        <View className="flex-1 justify-center bg-black/50 px-6">
          <View className="rounded-2xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-3" style={{ color: colors.text }}>
              Add Savings Contribution
            </Text>
            <TextInput
              value={contributionInput}
              onChangeText={setContributionInput}
              keyboardType="decimal-pad"
              placeholder="Amount (₹)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-4"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setContributeGoalId(null)}
                className="flex-1 py-3 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleContribute()}
                className="flex-1 py-3 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Add</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
