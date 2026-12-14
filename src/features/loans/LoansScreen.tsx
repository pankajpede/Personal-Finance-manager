import React, { useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { useFinanceMutations, useLoans } from '../../hooks/useFinanceQueries';
import type { LoanType } from '../../types/domain';
import { loanFormSchema } from '../../schemas/domain';
import { formatINR, parseRupeesToPaise, sumPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';

const LOAN_TYPES: Array<{ value: LoanType; label: string }> = [
  { value: 'personal', label: 'Personal' },
  { value: 'home', label: 'Home' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'education', label: 'Education' },
  { value: 'other', label: 'Other' },
];

export default function LoansScreen() {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const { data: loans = [] } = useLoans();
  const { createLoan } = useFinanceMutations();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [loanType, setLoanType] = useState<LoanType>('personal');
  const [principalInput, setPrincipalInput] = useState('');
  const [outstandingInput, setOutstandingInput] = useState('');
  const [emiInput, setEmiInput] = useState('');
  const [rateInput, setRateInput] = useState('');
  const [nextEmiDate, setNextEmiDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const totalOutstanding = sumPaise(
    loans.filter((l) => l.status === 'active').map((l) => l.outstanding_principal),
  );

  const handleCreate = async () => {
    setError(null);
    let principalPaise = 0;
    let outstandingPaise = 0;
    let emiPaise = 0;
    try {
      principalPaise = parseRupeesToPaise(principalInput);
      outstandingPaise = parseRupeesToPaise(outstandingInput || principalInput);
      emiPaise = parseRupeesToPaise(emiInput || '0');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enter valid amounts');
      return;
    }

    const rateBps = Math.round((Number(rateInput || '0') || 0) * 100);
    const parsed = loanFormSchema.safeParse({
      name,
      lender_name: lender,
      loan_type: loanType,
      principal_amount_paise: principalPaise,
      outstanding_principal_paise: outstandingPaise,
      emi_amount_paise: emiPaise,
      interest_rate_bps: rateBps,
      next_emi_date: nextEmiDate.trim() || null,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid loan');
      return;
    }

    await createLoan.mutateAsync(parsed.data);
    setName('');
    setLender('');
    setPrincipalInput('');
    setOutstandingInput('');
    setEmiInput('');
    setRateInput('');
    setNextEmiDate('');
    setModalOpen(false);
  };

  return (
    <ScreenWrapper
      title="Loans & Liabilities"
      subtitle={`Outstanding: ${formatINR(totalOutstanding, { showDecimals: false })}`}
      headerRight={
        <TouchableOpacity
          onPress={() => setModalOpen(true)}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="add" size={18} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">Add</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5 gap-3.5">
        {loans.length === 0 ? (
          <EmptyState
            icon="business-outline"
            title="No Loans Tracked"
            description="Track personal, home, vehicle loans, credit card dues, EMIs, and interest rates."
            actionLabel="Add Loan"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          loans.map((loan, idx) => (
            <AnimatedSection key={loan.id} delay={idx * 40}>
              <ScalePressable
                onPress={() => navigation.navigate('LoanDetail', { loanId: loan.id })}
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                <View className="flex-row justify-between items-start">
                  <View className="flex-1 mr-2">
                    <Text className="text-base font-bold" style={{ color: colors.text }}>
                      {loan.name}
                    </Text>
                    <Text className="text-xs mt-0.5 capitalize" style={{ color: colors.textMuted }}>
                      {loan.loan_type.replace('_', ' ')}
                      {loan.lender_name ? ` · ${loan.lender_name}` : ''}
                    </Text>
                  </View>
                  <Text className="text-base font-bold" style={{ color: colors.expense }}>
                    {formatINR(loan.outstanding_principal, { showDecimals: false })}
                  </Text>
                </View>

                <View className="flex-row justify-between mt-3 pt-2.5 border-t" style={{ borderColor: colors.border }}>
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    EMI: {formatINR(loan.emi_amount, { showDecimals: false })} · {(loan.interest_rate_bps / 100).toFixed(2)}% p.a.
                  </Text>
                  <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                    {loan.next_emi_date ? `Next: ${loan.next_emi_date}` : loan.status.toUpperCase()}
                  </Text>
                </View>
              </ScalePressable>
            </AnimatedSection>
          ))
        )}
      </View>

      <Modal visible={modalOpen} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <ScrollView className="max-h-[85%] rounded-t-3xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              Add Loan / Liability
            </Text>
            {error ? <Text className="text-red-600 text-xs mb-3">{error}</Text> : null}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              <View className="flex-row gap-2">
                {LOAN_TYPES.map((lt) => (
                  <TouchableOpacity
                    key={lt.value}
                    onPress={() => setLoanType(lt.value)}
                    className="px-3.5 py-2 rounded-full border"
                    style={{
                      backgroundColor: loanType === lt.value ? colors.primary : 'transparent',
                      borderColor: loanType === lt.value ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: loanType === lt.value ? '#FFFFFF' : colors.textMuted }}>
                      {lt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Loan name (e.g. Home Loan)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <TextInput
              value={lender}
              onChangeText={setLender}
              placeholder="Bank / Lender (optional)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <View className="flex-row gap-3 mb-3">
              <TextInput
                value={principalInput}
                onChangeText={setPrincipalInput}
                keyboardType="decimal-pad"
                placeholder="Principal (₹)"
                placeholderTextColor={colors.textSubtle}
                className="flex-1 rounded-xl border px-4 py-3"
                style={{ borderColor: colors.border, color: colors.text }}
              />
              <TextInput
                value={outstandingInput}
                onChangeText={setOutstandingInput}
                keyboardType="decimal-pad"
                placeholder="Outstanding (₹)"
                placeholderTextColor={colors.textSubtle}
                className="flex-1 rounded-xl border px-4 py-3"
                style={{ borderColor: colors.border, color: colors.text }}
              />
            </View>
            <View className="flex-row gap-3 mb-3">
              <TextInput
                value={emiInput}
                onChangeText={setEmiInput}
                keyboardType="decimal-pad"
                placeholder="Monthly EMI (₹)"
                placeholderTextColor={colors.textSubtle}
                className="flex-1 rounded-xl border px-4 py-3"
                style={{ borderColor: colors.border, color: colors.text }}
              />
              <TextInput
                value={rateInput}
                onChangeText={setRateInput}
                keyboardType="decimal-pad"
                placeholder="Interest % p.a."
                placeholderTextColor={colors.textSubtle}
                className="flex-1 rounded-xl border px-4 py-3"
                style={{ borderColor: colors.border, color: colors.text }}
              />
            </View>
            <TextInput
              value={nextEmiDate}
              onChangeText={setNextEmiDate}
              placeholder="Next EMI date YYYY-MM-DD (optional)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-5"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <View className="flex-row gap-3 pb-8">
              <ScalePressable
                onPress={() => setModalOpen(false)}
                className="flex-1 py-3.5 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleCreate()}
                className="flex-1 py-3.5 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Save Loan</Text>
              </ScalePressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
