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
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import {
  useAccounts,
  useCategories,
  useFinanceMutations,
  useSmsImports,
} from '../../hooks/useFinanceQueries';
import type { SmsImport, TransactionType } from '../../types/domain';
import { formatINR, parseRupeesToPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';

export default function SmsReviewScreen() {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();

  const { data: smsImports = [] } = useSmsImports();
  const { data: accounts = [] } = useAccounts(false);
  const { data: categories = [] } = useCategories();
  const { confirmSmsImport, rejectSmsImport } = useFinanceMutations();

  const [filterStatus, setFilterStatus] = useState<'pending' | 'all'>('pending');
  const [editingItem, setEditingItem] = useState<SmsImport | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editMerchant, setEditMerchant] = useState('');
  const [editAccountId, setEditAccountId] = useState<string>('');
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const visibleItems = useMemo(
    () =>
      filterStatus === 'pending'
        ? smsImports.filter((item) => item.status === 'pending')
        : smsImports,
    [smsImports, filterStatus],
  );

  const openEditModal = (item: SmsImport) => {
    setEditingItem(item);
    setEditAmount(item.amount ? (item.amount / 100).toFixed(2) : '');
    setEditMerchant(item.merchant ?? item.sender);
    setEditAccountId(item.matched_account_id ?? accounts[0]?.id ?? '');
    setEditCategoryId(item.suggested_category_id);
  };

  const handleQuickConfirm = async (item: SmsImport) => {
    if (item.detected_type === 'failed') {
      Alert.alert('Failed Bank Alert', 'Failed transactions cannot be saved as completed payments. Reject instead?');
      return;
    }

    const targetAccountId = item.matched_account_id ?? accounts[0]?.id;
    if (!targetAccountId) {
      Alert.alert(
        'Account Required',
        'Create an account first so this SMS transaction can update its balance.',
        [{ text: 'Add Account', onPress: () => navigation.navigate('AccountForm') }],
      );
      return;
    }

    await confirmSmsImport.mutateAsync({
      smsImportId: item.id,
      overrides: {
        accountId: targetAccountId,
        categoryId: item.suggested_category_id,
      },
    });
  };

  const handleSaveEditedConfirm = async () => {
    if (!editingItem) return;
    if (!editAccountId) {
      Alert.alert('Select Account', 'Please choose an account before confirming.');
      return;
    }

    let amountPaise = editingItem.amount ?? 0;
    try {
      amountPaise = parseRupeesToPaise(editAmount);
    } catch (e) {
      Alert.alert('Invalid Amount', e instanceof Error ? e.message : 'Enter a valid amount');
      return;
    }

    const txType: TransactionType =
      editingItem.detected_type === 'income' || editingItem.detected_type === 'reversal'
        ? 'income'
        : editingItem.detected_type === 'transfer'
          ? 'transfer'
          : 'expense';

    await confirmSmsImport.mutateAsync({
      smsImportId: editingItem.id,
      overrides: {
        accountId: editAccountId,
        categoryId: editCategoryId,
        amountPaise,
        type: txType,
        merchant: editMerchant,
      },
    });
    setEditingItem(null);
  };

  return (
    <ScreenWrapper
      title="SMS Review Queue"
      subtitle="Confirm, edit, or reject detected alerts"
      headerRight={
        <TouchableOpacity
          onPress={() => navigation.navigate('SmsSettings')}
          className="bg-white/20 px-3 py-1.5 rounded-full">
          <Ionicons name="settings-outline" size={18} color="white" />
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5 gap-4">
        <View
          className="flex-row p-1 rounded-2xl border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {(
            [
              ['pending', `Pending (${smsImports.filter((i) => i.status === 'pending').length})`],
              ['all', `History (${smsImports.length})`],
            ] as const
          ).map(([val, lbl]) => {
            const active = filterStatus === val;
            return (
              <TouchableOpacity
                key={val}
                onPress={() => setFilterStatus(val)}
                className="flex-1 py-2.5 rounded-xl items-center"
                style={{ backgroundColor: active ? colors.primary : 'transparent' }}>
                <Text
                  className="text-xs font-semibold"
                  style={{ color: active ? '#FFFFFF' : colors.textMuted }}>
                  {lbl}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {visibleItems.length === 0 ? (
          <EmptyState
            icon="chatbubble-ellipses-outline"
            title="No Pending SMS Transactions"
            description="Detected bank debit and credit alerts will appear here for your confirmation."
            actionLabel="SMS Detection Settings"
            onAction={() => navigation.navigate('SmsSettings')}
          />
        ) : (
          <View className="gap-3">
            {visibleItems.map((item, idx) => {
              const matchedAcc = item.matched_account_id
                ? accountMap.get(item.matched_account_id)
                : null;
              const suggestedCat = item.suggested_category_id
                ? categoryMap.get(item.suggested_category_id)
                : null;
              const isCredit =
                item.detected_type === 'income' || item.detected_type === 'reversal';

              return (
                <AnimatedSection
                  key={item.id}
                  delay={idx * 35}
                  className="rounded-2xl p-4 border"
                  style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                  <View className="flex-row justify-between items-start mb-2">
                    <View className="flex-1 mr-2">
                      <Text className="text-base font-bold" style={{ color: colors.text }}>
                        {item.merchant || item.sender}
                      </Text>
                      <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                        {item.sender} · {item.message_timestamp.slice(0, 10)}
                        {item.account_last_four ? ` · A/c ••${item.account_last_four}` : ''}
                      </Text>
                    </View>
                    <Text
                      className="text-base font-bold"
                      style={{
                        color:
                          item.detected_type === 'failed'
                            ? colors.warning
                            : isCredit
                              ? colors.income
                              : colors.expense,
                      }}>
                      {item.amount ? formatINR(item.amount) : '-'}
                    </Text>
                  </View>

                  <View className="flex-row flex-wrap gap-2 mb-3">
                    <View
                      className="px-2.5 py-1 rounded-full"
                      style={{ backgroundColor: colors.primarySoft }}>
                      <Text className="text-[11px] font-semibold uppercase" style={{ color: colors.primary }}>
                        {item.detected_type}
                      </Text>
                    </View>
                    {item.payment_method ? (
                      <View
                        className="px-2.5 py-1 rounded-full border"
                        style={{ borderColor: colors.border }}>
                        <Text className="text-[11px] uppercase" style={{ color: colors.textMuted }}>
                          {item.payment_method}
                        </Text>
                      </View>
                    ) : null}
                    {matchedAcc ? (
                      <View
                        className="px-2.5 py-1 rounded-full border"
                        style={{ borderColor: colors.border }}>
                        <Text className="text-[11px]" style={{ color: colors.textMuted }}>
                          {matchedAcc.nickname || matchedAcc.name}
                        </Text>
                      </View>
                    ) : null}
                    {suggestedCat ? (
                      <View
                        className="px-2.5 py-1 rounded-full border"
                        style={{ borderColor: colors.border }}>
                        <Text className="text-[11px]" style={{ color: colors.textMuted }}>
                          {suggestedCat.name}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {item.available_balance !== null ? (
                    <Text className="text-[11px] mb-3" style={{ color: colors.textSubtle }}>
                      Avl Bal reported: {formatINR(item.available_balance)}
                      {item.reference_id ? ` · Ref: ${item.reference_id}` : ''}
                    </Text>
                  ) : null}

                  {item.status === 'pending' ? (
                    <View className="flex-row gap-2.5">
                      <ScalePressable
                        onPress={() => void rejectSmsImport.mutateAsync(item.id)}
                        className="flex-1 py-2.5 rounded-xl border items-center"
                        style={{ borderColor: colors.border }}>
                        <Text className="text-xs font-semibold" style={{ color: colors.expense }}>
                          Reject
                        </Text>
                      </ScalePressable>
                      <ScalePressable
                        onPress={() => openEditModal(item)}
                        className="flex-1 py-2.5 rounded-xl border items-center"
                        style={{ borderColor: colors.primary }}>
                        <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                          Edit
                        </Text>
                      </ScalePressable>
                      {item.detected_type !== 'failed' ? (
                        <ScalePressable
                          onPress={() => void handleQuickConfirm(item)}
                          className="flex-1 py-2.5 rounded-xl items-center"
                          style={{ backgroundColor: colors.primary }}>
                          <Text className="text-white text-xs font-semibold">Confirm</Text>
                        </ScalePressable>
                      ) : null}
                    </View>
                  ) : (
                    <Text className="text-xs font-semibold uppercase" style={{ color: colors.textMuted }}>
                      Status: {item.status}
                    </Text>
                  )}
                </AnimatedSection>
              );
            })}
          </View>
        )}
      </View>

      <Modal visible={Boolean(editingItem)} transparent animationType="slide">
        <View className="flex-1 justify-end bg-black/50">
          <View className="rounded-t-3xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-4" style={{ color: colors.text }}>
              Edit & Confirm SMS Transaction
            </Text>
            <TextInput
              value={editMerchant}
              onChangeText={setEditMerchant}
              placeholder="Merchant / Payee"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <TextInput
              value={editAmount}
              onChangeText={setEditAmount}
              keyboardType="decimal-pad"
              placeholder="Amount (₹)"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-3"
              style={{ borderColor: colors.border, color: colors.text }}
            />

            <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
              Account
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
              <View className="flex-row gap-2">
                {accounts.map((acc) => (
                  <TouchableOpacity
                    key={acc.id}
                    onPress={() => setEditAccountId(acc.id)}
                    className="px-3.5 py-2 rounded-full border"
                    style={{
                      backgroundColor: editAccountId === acc.id ? colors.primary : 'transparent',
                      borderColor: editAccountId === acc.id ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: editAccountId === acc.id ? '#FFFFFF' : colors.textMuted }}>
                      {acc.nickname || acc.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
              Category
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-5">
              <View className="flex-row gap-2">
                {categories
                  .filter((c) => !c.parent_id)
                  .map((cat) => (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setEditCategoryId(cat.id)}
                      className="px-3.5 py-2 rounded-full border"
                      style={{
                        backgroundColor: editCategoryId === cat.id ? colors.primarySoft : 'transparent',
                        borderColor: editCategoryId === cat.id ? colors.primary : colors.border,
                      }}>
                      <Text
                        className="text-xs font-semibold"
                        style={{ color: editCategoryId === cat.id ? colors.primary : colors.textMuted }}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </View>
            </ScrollView>

            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setEditingItem(null)}
                className="flex-1 py-3.5 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleSaveEditedConfirm()}
                className="flex-1 py-3.5 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Confirm & Save</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}
