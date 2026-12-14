import React, { useState } from 'react';
import { Alert, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import {
  useAccounts,
  useFinanceMutations,
  useLoanPayments,
  useLoans,
} from '../../hooks/useFinanceQueries';
import { formatINR, parseRupeesToPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';

export default function LoanDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const loanId: string = route.params?.loanId;
  const colors = useThemeColors();

  const { data: loans = [] } = useLoans();
  const { data: payments = [] } = useLoanPayments(loanId);
  const { data: accounts = [] } = useAccounts(false);
  const { recordLoanPayment, deleteLoan } = useFinanceMutations();

  const loan = loans.find((l) => l.id === loanId);
  const [payModal, setPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState(
    loan && loan.emi_amount > 0 ? (loan.emi_amount / 100).toFixed(2) : '',
  );
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);

  if (!loan) {
    return (
      <ScreenWrapper title="Loan">
        <View className="px-5 pt-8">
          <EmptyState
            icon="business-outline"
            title="Loan Not Found"
            description="This loan record may have been removed."
          />
        </View>
      </ScreenWrapper>
    );
  }

  const handleRecordPayment = async () => {
    try {
      const amountPaise = parseRupeesToPaise(payAmount);
      await recordLoanPayment.mutateAsync({
        loan_id: loan.id,
        amount_paise: amountPaise,
        account_id: accountId,
      });
      setPayModal(false);
    } catch (e) {
      Alert.alert('Invalid Payment', e instanceof Error ? e.message : 'Enter a valid payment amount');
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Loan?', `Remove "${loan.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteLoan.mutateAsync(loan.id);
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <ScreenWrapper
      title={loan.name}
      subtitle={loan.lender_name || loan.loan_type}
      headerRight={
        <TouchableOpacity onPress={handleDelete}>
          <Ionicons name="trash-outline" size={20} color="white" />
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5 gap-4">
        <AnimatedSection
          className="rounded-2xl p-5 border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-xs uppercase font-semibold" style={{ color: colors.textMuted }}>
            Outstanding Principal
          </Text>
          <Text className="text-3xl font-bold mt-1" style={{ color: colors.expense }}>
            {formatINR(loan.outstanding_principal)}
          </Text>
          <Text className="text-xs mt-1" style={{ color: colors.textMuted }}>
            Original: {formatINR(loan.principal_amount, { showDecimals: false })} · Rate:{' '}
            {(loan.interest_rate_bps / 100).toFixed(2)}% p.a.
          </Text>

          <ScalePressable
            onPress={() => {
              setPayAmount(loan.emi_amount > 0 ? (loan.emi_amount / 100).toFixed(2) : '');
              setPayModal(true);
            }}
            className="mt-4 py-3 rounded-xl items-center"
            style={{ backgroundColor: colors.primary }}>
            <Text className="text-white text-sm font-bold">Record EMI / Repayment</Text>
          </ScalePressable>
        </AnimatedSection>

        <Text className="text-base font-bold" style={{ color: colors.text }}>
          Repayment History ({payments.length})
        </Text>

        {payments.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No Repayments Yet"
            description="Recorded EMI payments will reduce outstanding principal and show here."
          />
        ) : (
          <View
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            {payments.map((p) => (
              <View
                key={p.id}
                className="flex-row justify-between items-center px-4 py-3.5 border-b"
                style={{ borderColor: colors.border }}>
                <View>
                  <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                    Payment on {p.payment_date}
                  </Text>
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    Principal reduced: {formatINR(p.principal_component, { showDecimals: false })}
                  </Text>
                </View>
                <Text className="text-sm font-bold" style={{ color: colors.income }}>
                  {formatINR(p.amount)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <Modal visible={payModal} transparent animationType="fade">
        <View className="flex-1 justify-center bg-black/50 px-6">
          <View className="rounded-2xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-3" style={{ color: colors.text }}>
              Record Loan Payment
            </Text>
            <TextInput
              value={payAmount}
              onChangeText={setPayAmount}
              keyboardType="decimal-pad"
              placeholder="Amount (₹)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            {accounts.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
                <View className="flex-row gap-2">
                  {accounts.map((acc) => (
                    <TouchableOpacity
                      key={acc.id}
                      onPress={() => setAccountId(acc.id)}
                      className="px-3 py-1.5 rounded-full border"
                      style={{
                        backgroundColor: accountId === acc.id ? colors.primarySoft : 'transparent',
                        borderColor: accountId === acc.id ? colors.primary : colors.border,
                      }}>
                      <Text
                        className="text-xs font-semibold"
                        style={{ color: accountId === acc.id ? colors.primary : colors.textMuted }}>
                        {acc.nickname || acc.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            ) : null}
            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setPayModal(false)}
                className="flex-1 py-3 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleRecordPayment()}
                className="flex-1 py-3 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Record</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
