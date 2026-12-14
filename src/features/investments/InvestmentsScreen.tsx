import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { useFinanceMutations, useInvestments } from '../../hooks/useFinanceQueries';
import type { InvestmentType } from '../../types/domain';
import { investmentFormSchema } from '../../schemas/domain';
import { computeInvestmentSummary } from '../../utils/financeMath';
import { formatINR, parseRupeesToPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';

const INVESTMENT_TYPES: Array<{ value: InvestmentType; label: string }> = [
  { value: 'mutual_fund', label: 'Mutual Fund' },
  { value: 'stocks', label: 'Stocks' },
  { value: 'fixed_deposit', label: 'FD' },
  { value: 'recurring_deposit', label: 'RD' },
  { value: 'ppf', label: 'PPF' },
  { value: 'gold', label: 'Gold' },
  { value: 'other', label: 'Other' },
];

export default function InvestmentsScreen() {
  const colors = useThemeColors();
  const { data: investments = [] } = useInvestments();
  const { saveInvestment, deleteInvestment } = useFinanceMutations();

  const summary = useMemo(() => computeInvestmentSummary(investments), [investments]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [type, setType] = useState<InvestmentType>('mutual_fund');
  const [institution, setInstitution] = useState('');
  const [investedInput, setInvestedInput] = useState('');
  const [currentInput, setCurrentInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const openModal = (inv?: (typeof investments)[number]) => {
    setError(null);
    if (inv) {
      setEditingId(inv.id);
      setName(inv.name);
      setType(inv.type);
      setInstitution(inv.institution ?? '');
      setInvestedInput((inv.invested_amount / 100).toFixed(2));
      setCurrentInput((inv.current_value / 100).toFixed(2));
    } else {
      setEditingId(undefined);
      setName('');
      setType('mutual_fund');
      setInstitution('');
      setInvestedInput('');
      setCurrentInput('');
    }
    setModalOpen(true);
  };

  const handleSave = async () => {
    setError(null);
    let investedPaise = 0;
    let currentPaise = 0;
    try {
      investedPaise = parseRupeesToPaise(investedInput || '0');
      currentPaise = parseRupeesToPaise(currentInput || '0');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enter valid amounts');
      return;
    }

    const parsed = investmentFormSchema.safeParse({
      name,
      type,
      institution,
      invested_amount_paise: investedPaise,
      current_value_paise: currentPaise,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid investment');
      return;
    }

    await saveInvestment.mutateAsync({ id: editingId, ...parsed.data });
    setModalOpen(false);
  };

  return (
    <ScreenWrapper
      title="Investments"
      subtitle="Manual portfolio valuation"
      headerRight={
        <TouchableOpacity
          onPress={() => openModal()}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="add" size={18} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">Add</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5 gap-4">
        <AnimatedSection
          className="rounded-2xl p-5 border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-xs uppercase font-semibold" style={{ color: colors.textMuted }}>
            Current Valuation
          </Text>
          <Text className="text-3xl font-bold mt-1" style={{ color: colors.primary }}>
            {formatINR(summary.totalCurrentValue)}
          </Text>
          <View className="flex-row justify-between mt-3 pt-3 border-t" style={{ borderColor: colors.border }}>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Invested: {formatINR(summary.totalInvested, { showDecimals: false })}
            </Text>
            <Text
              className="text-xs font-bold"
              style={{ color: summary.totalGain >= 0 ? colors.income : colors.expense }}>
              {summary.totalGain >= 0 ? '+' : ''}
              {formatINR(summary.totalGain, { showDecimals: false })} ({summary.returnPct}%)
            </Text>
          </View>
        </AnimatedSection>

        {investments.length === 0 ? (
          <EmptyState
            icon="trending-up-outline"
            title="No Investments Tracked"
            description="Manually track Mutual Funds, Stocks, Fixed Deposits, RD, PPF, and Gold valuations."
            actionLabel="Add Investment"
            onAction={() => openModal()}
          />
        ) : (
          <View className="gap-3">
            {investments.map((inv, idx) => {
              const gain = inv.current_value - inv.invested_amount;
              return (
                <AnimatedSection key={inv.id} delay={idx * 40}>
                  <ScalePressable
                    onPress={() => openModal(inv)}
                    className="rounded-2xl p-4 border"
                    style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                    <View className="flex-row justify-between items-start">
                      <View className="flex-1 mr-2">
                        <Text className="text-base font-bold" style={{ color: colors.text }}>
                          {inv.name}
                        </Text>
                        <Text className="text-xs mt-0.5 capitalize" style={{ color: colors.textMuted }}>
                          {inv.type.replace('_', ' ')}
                          {inv.institution ? ` · ${inv.institution}` : ''}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => void deleteInvestment.mutateAsync(inv.id)}>
                        <Ionicons name="trash-outline" size={18} color={colors.textSubtle} />
                      </TouchableOpacity>
                    </View>

                    <View className="flex-row justify-between mt-3 pt-2.5 border-t" style={{ borderColor: colors.border }}>
                      <Text className="text-xs" style={{ color: colors.textMuted }}>
                        Invested: {formatINR(inv.invested_amount, { showDecimals: false })}
                      </Text>
                      <Text
                        className="text-sm font-bold"
                        style={{ color: gain >= 0 ? colors.income : colors.expense }}>
                        {formatINR(inv.current_value, { showDecimals: false })} ({gain >= 0 ? '+' : ''}
                        {formatINR(gain, { showDecimals: false })})
                      </Text>
                    </View>
                  </ScalePressable>
                </AnimatedSection>
              );
            })}
          </View>
        )}
      </View>

      <Modal visible={modalOpen} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="rounded-t-3xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              {editingId ? 'Update Investment' : 'Add Investment'}
            </Text>
            {error ? <Text className="text-red-600 text-xs mb-3">{error}</Text> : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              <View className="flex-row gap-2">
                {INVESTMENT_TYPES.map((it) => (
                  <TouchableOpacity
                    key={it.value}
                    onPress={() => setType(it.value)}
                    className="px-3.5 py-2 rounded-full border"
                    style={{
                      backgroundColor: type === it.value ? colors.primary : 'transparent',
                      borderColor: type === it.value ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: type === it.value ? '#FFFFFF' : colors.textMuted }}>
                      {it.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Name (e.g. Nifty 50 Index Fund, PPF)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <TextInput
              value={institution}
              onChangeText={setInstitution}
              placeholder="Platform / Bank (optional)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <View className="flex-row gap-3 mb-5">
              <TextInput
                value={investedInput}
                onChangeText={setInvestedInput}
                keyboardType="decimal-pad"
                placeholder="Invested (₹)"
                placeholderTextColor={colors.textSubtle}
                className="flex-1 rounded-xl border px-4 py-3"
                style={{ borderColor: colors.border, color: colors.text }}
              />
              <TextInput
                value={currentInput}
                onChangeText={setCurrentInput}
                keyboardType="decimal-pad"
                placeholder="Current Value (₹)"
                placeholderTextColor={colors.textSubtle}
                className="flex-1 rounded-xl border px-4 py-3"
                style={{ borderColor: colors.border, color: colors.text }}
              />
            </View>
            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setModalOpen(false)}
                className="flex-1 py-3.5 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleSave()}
                className="flex-1 py-3.5 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Save</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
