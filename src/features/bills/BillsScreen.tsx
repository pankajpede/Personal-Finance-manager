import React, { useState } from 'react';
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
  useAccounts,
  useBills,
  useFinanceMutations,
  useRecurringTransactions,
} from '../../hooks/useFinanceQueries';
import type { BillFrequency } from '../../types/domain';
import { billFormSchema } from '../../schemas/domain';
import { formatINR, parseRupeesToPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';

const FREQUENCIES: BillFrequency[] = ['monthly', 'quarterly', 'yearly', 'weekly', 'once'];

export default function BillsScreen() {
  const colors = useThemeColors();
  const { data: bills = [] } = useBills();
  const { data: recurring = [] } = useRecurringTransactions();
  const { data: accounts = [] } = useAccounts(false);
  const { createBill, markBillPaid, deleteBill, createRecurring, runRecurringNow } =
    useFinanceMutations();

  const [activeTab, setActiveTab] = useState<'bills' | 'recurring'>('bills');
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [frequency, setFrequency] = useState<BillFrequency>('monthly');
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setError(null);
    let paise = 0;
    try {
      paise = parseRupeesToPaise(amountInput);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid amount');
      return;
    }

    if (activeTab === 'bills') {
      const parsed = billFormSchema.safeParse({
        title,
        amount_paise: paise,
        due_date: dueDate,
        frequency,
        account_id: accountId,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Invalid bill details');
        return;
      }
      await createBill.mutateAsync(parsed.data);
    } else {
      if (!accountId) {
        setError('Please select an account for recurring transactions');
        return;
      }
      await createRecurring.mutateAsync({
        title: title.trim() || 'Recurring Payment',
        type: 'expense',
        amount_paise: paise,
        account_id: accountId,
        frequency: frequency === 'once' ? 'monthly' : frequency,
        start_date: dueDate,
      });
    }

    setTitle('');
    setAmountInput('');
    setModalVisible(false);
  };

  const handleMarkPaid = (billId: string, billTitle: string, billAccountId: string | null) => {
    const targetAccount = billAccountId ?? accounts[0]?.id ?? null;
    Alert.alert(
      'Mark Bill Paid?',
      targetAccount
        ? `Mark "${billTitle}" as paid and record an expense transaction?`
        : `Mark "${billTitle}" as paid?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Paid',
          onPress: () => void markBillPaid.mutateAsync({ billId, accountId: targetAccount }),
        },
      ],
    );
  };

  return (
    <ScreenWrapper
      title="Bills & Recurring"
      subtitle="EMIs, rent, utilities & subscriptions"
      headerRight={
        <TouchableOpacity
          onPress={() => setModalVisible(true)}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="add" size={18} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">Add</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5">
        <View
          className="flex-row p-1 rounded-2xl border mb-5"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {(
            [
              ['bills', `Bills (${bills.filter((b) => b.status !== 'paid').length} due)`],
              ['recurring', `Recurring (${recurring.length})`],
            ] as const
          ).map(([key, label]) => {
            const active = activeTab === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setActiveTab(key)}
                className="flex-1 py-2.5 rounded-xl items-center"
                style={{ backgroundColor: active ? colors.primary : 'transparent' }}>
                <Text
                  className="text-xs font-semibold"
                  style={{ color: active ? '#FFFFFF' : colors.textMuted }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {activeTab === 'bills' ? (
          bills.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title="No Bills Added"
              description="Track electricity, internet, house rent, insurance, and credit card bills here."
              actionLabel="Add Bill"
              onAction={() => setModalVisible(true)}
            />
          ) : (
            <View className="gap-3">
              {bills.map((bill, idx) => {
                const isPaid = bill.status === 'paid';
                return (
                  <AnimatedSection
                    key={bill.id}
                    delay={idx * 35}
                    className="rounded-2xl p-4 border"
                    style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                    <View className="flex-row items-center justify-between mb-2">
                      <View className="flex-1 mr-2">
                        <Text className="text-base font-bold" style={{ color: colors.text }}>
                          {bill.title}
                        </Text>
                        <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                          Due {bill.due_date} · {bill.frequency}
                        </Text>
                      </View>
                      <Text className="text-base font-bold" style={{ color: colors.text }}>
                        {formatINR(bill.amount)}
                      </Text>
                    </View>

                    <View className="flex-row items-center justify-between mt-2">
                      <View
                        className="px-2.5 py-1 rounded-full"
                        style={{
                          backgroundColor: isPaid ? colors.incomeSoft : colors.warningSoft,
                        }}>
                        <Text
                          className="text-[11px] font-semibold uppercase"
                          style={{ color: isPaid ? colors.income : colors.warning }}>
                          {bill.status}
                        </Text>
                      </View>

                      <View className="flex-row items-center gap-3">
                        {!isPaid ? (
                          <ScalePressable
                            onPress={() => handleMarkPaid(bill.id, bill.title, bill.account_id)}
                            className="px-3.5 py-1.5 rounded-xl"
                            style={{ backgroundColor: colors.primary }}>
                            <Text className="text-white text-xs font-semibold">Mark Paid</Text>
                          </ScalePressable>
                        ) : null}
                        <TouchableOpacity onPress={() => void deleteBill.mutateAsync(bill.id)}>
                          <Ionicons name="trash-outline" size={18} color={colors.textSubtle} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </AnimatedSection>
                );
              })}
            </View>
          )
        ) : recurring.length === 0 ? (
          <EmptyState
            icon="repeat-outline"
            title="No Recurring Payments"
            description="Set up recurring EMIs, SIPs, salary, or OTT subscriptions to generate transactions in one tap."
            actionLabel="Add Recurring"
            onAction={() => setModalVisible(true)}
          />
        ) : (
          <View className="gap-3">
            {recurring.map((rec, idx) => (
              <AnimatedSection
                key={rec.id}
                delay={idx * 35}
                className="rounded-2xl p-4 border flex-row items-center justify-between"
                style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                <View className="flex-1 mr-3">
                  <Text className="text-base font-bold" style={{ color: colors.text }}>
                    {rec.title}
                  </Text>
                  <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                    Next: {rec.next_run_date} · {rec.frequency}
                  </Text>
                </View>
                <View className="items-end gap-2">
                  <Text className="text-sm font-bold" style={{ color: colors.text }}>
                    {formatINR(rec.amount)}
                  </Text>
                  <ScalePressable
                    onPress={() => void runRecurringNow.mutateAsync(rec.id)}
                    className="px-3 py-1.5 rounded-xl"
                    style={{ backgroundColor: colors.primarySoft }}>
                    <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                      Record Now
                    </Text>
                  </ScalePressable>
                </View>
              </AnimatedSection>
            ))}
          </View>
        )}
      </View>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="rounded-t-3xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              {activeTab === 'bills' ? 'Add Upcoming Bill' : 'Add Recurring Payment'}
            </Text>

            {error ? <Text className="text-red-600 text-xs mb-3">{error}</Text> : null}

            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title (e.g. House Rent, Electricity)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 text-base mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />

            <View className="flex-row gap-3 mb-3">
              <TextInput
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="decimal-pad"
                placeholder="Amount (₹)"
                placeholderTextColor={colors.textSubtle}
                className="flex-1 rounded-xl border px-4 py-3 text-base"
                style={{ borderColor: colors.border, color: colors.text }}
              />
              <TextInput
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textSubtle}
                className="w-36 rounded-xl border px-3 py-3 text-sm"
                style={{ borderColor: colors.border, color: colors.text }}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              <View className="flex-row gap-2">
                {FREQUENCIES.map((f) => (
                  <TouchableOpacity
                    key={f}
                    onPress={() => setFrequency(f)}
                    className="px-3.5 py-2 rounded-full border"
                    style={{
                      backgroundColor: frequency === f ? colors.primary : 'transparent',
                      borderColor: frequency === f ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold capitalize"
                      style={{ color: frequency === f ? '#FFFFFF' : colors.textMuted }}>
                      {f}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            {accounts.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
                <View className="flex-row gap-2">
                  {accounts.map((acc) => (
                    <TouchableOpacity
                      key={acc.id}
                      onPress={() => setAccountId(acc.id)}
                      className="px-3.5 py-2 rounded-full border"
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
                onPress={() => setModalVisible(false)}
                className="flex-1 py-3.5 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text className="font-semibold" style={{ color: colors.textMuted }}>
                  Cancel
                </Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleCreate()}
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
