import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import {
  useAccounts,
  useCategories,
  useFinanceMutations,
  useTransactions,
} from '../../hooks/useFinanceQueries';
import { transactionFormSchema } from '../../schemas/domain';
import type { PaymentMethod, TransactionType } from '../../types/domain';
import { findDuplicateTransaction } from '../../utils/financeMath';
import { parseRupeesToPaise } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import { ScalePressable } from '../../components/common/AnimatedPrimitives';
import { supabase } from '../../services/supabase/client';
import { useAuthStore } from '../../store/authStore';

const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'cash', label: 'Cash' },
  { value: 'netbanking', label: 'NetBanking' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'wallet', label: 'Wallet' },
  { value: 'auto_debit', label: 'Auto Debit' },
];

export default function TransactionFormScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const colors = useThemeColors();
  const userId = useAuthStore((s) => s.user?.id ?? null);

  const transactionId: string | undefined = route.params?.transactionId;
  const initialType: TransactionType = route.params?.initialType ?? 'expense';
  const initialAccountId: string | undefined = route.params?.initialAccountId;

  const { data: accounts = [] } = useAccounts(false);
  const { data: categories = [] } = useCategories();
  const { data: allTransactions = [] } = useTransactions();
  const { createTransaction, updateTransaction } = useFinanceMutations();

  const existing = allTransactions.find((t) => t.id === transactionId);

  const [type, setType] = useState<TransactionType>(existing?.type ?? initialType);
  const [amountInput, setAmountInput] = useState(
    existing ? (existing.amount / 100).toFixed(2) : '',
  );
  const [accountId, setAccountId] = useState<string>(
    existing?.account_id ?? initialAccountId ?? accounts[0]?.id ?? '',
  );
  const [toAccountId, setToAccountId] = useState<string | null>(
    existing?.to_account_id ?? null,
  );
  const [categoryId, setCategoryId] = useState<string | null>(existing?.category_id ?? null);
  const [subcategoryId, setSubcategoryId] = useState<string | null>(
    existing?.subcategory_id ?? null,
  );
  const [merchant, setMerchant] = useState(existing?.merchant ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(
    existing?.payment_method ?? 'upi',
  );
  const [dateStr, setDateStr] = useState(
    (existing?.transaction_date ?? new Date().toISOString()).slice(0, 10),
  );
  const [description, setDescription] = useState(existing?.description ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [referenceId, setReferenceId] = useState(existing?.reference_id ?? '');
  const [attachmentPath, setAttachmentPath] = useState<string | null>(
    existing?.attachment_path ?? null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId && accounts.length > 0) {
      setAccountId(accounts[0].id);
    }
  }, [accountId, accounts]);

  const topCategories = useMemo(
    () =>
      categories.filter(
        (c) => !c.parent_id && c.type === (type === 'income' ? 'income' : 'expense'),
      ),
    [categories, type],
  );

  const subcategories = useMemo(
    () => categories.filter((c) => c.parent_id && c.parent_id === categoryId),
    [categories, categoryId],
  );

  const isSaving = createTransaction.isPending || updateTransaction.isPending;

  const handleAttachReceipt = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to attach a receipt.');
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (picked.canceled || !picked.assets[0]?.uri) return;

    const localUri = picked.assets[0].uri;
    if (supabase && userId) {
      try {
        const res = await fetch(localUri);
        const buffer = await res.arrayBuffer();
        const ext = localUri.split('.').pop()?.toLowerCase() ?? 'jpg';
        const storagePath = `${userId}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('receipts')
          .upload(storagePath, buffer, {
            contentType: picked.assets[0].mimeType ?? 'image/jpeg',
          });
        if (!uploadError) {
          setAttachmentPath(storagePath);
          return;
        }
      } catch {
        // Fallback to local URI if offline
      }
    }
    setAttachmentPath(localUri);
  };

  const commitSave = async (validData: ReturnType<typeof transactionFormSchema.parse>) => {
    try {
      const isoDate = `${validData.transaction_date.slice(0, 10)}T12:00:00.000Z`;
      if (existing) {
        await updateTransaction.mutateAsync({
          id: existing.id,
          input: { ...validData, transaction_date: isoDate },
        });
      } else {
        await createTransaction.mutateAsync({
          ...validData,
          transaction_date: isoDate,
          source: 'manual',
        });
      }
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save transaction');
    }
  };

  const handleSubmit = async () => {
    setError(null);
    let paise = 0;
    try {
      paise = parseRupeesToPaise(amountInput);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Enter a valid amount');
      return;
    }

    const parsed = transactionFormSchema.safeParse({
      type,
      amount_paise: paise,
      account_id: accountId,
      to_account_id: type === 'transfer' ? toAccountId : null,
      category_id: type === 'transfer' ? null : categoryId,
      subcategory_id: type === 'transfer' ? null : subcategoryId,
      merchant,
      payment_method: paymentMethod,
      transaction_date: dateStr,
      description,
      notes,
      reference_id: referenceId,
      attachment_path: attachmentPath,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check transaction fields');
      return;
    }

    const duplicate = findDuplicateTransaction(
      {
        id: existing?.id,
        account_id: parsed.data.account_id,
        type: parsed.data.type,
        amount: parsed.data.amount_paise,
        transaction_date: `${parsed.data.transaction_date.slice(0, 10)}T12:00:00.000Z`,
        reference_id: parsed.data.reference_id,
      },
      allTransactions,
    );

    if (duplicate && !existing) {
      Alert.alert(
        'Possible Duplicate Transaction',
        'A similar transaction with the same amount and account (or reference ID) was already recorded recently. Save anyway?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save Anyway', onPress: () => void commitSave(parsed.data) },
        ],
      );
      return;
    }

    await commitSave(parsed.data);
  };

  return (
    <ScreenWrapper title={existing ? 'Edit Transaction' : 'Record Transaction'}>
      <View className="px-5 pt-5 gap-4">
        {accounts.length === 0 ? (
          <View className="rounded-2xl p-4 bg-amber-50 border border-amber-200">
            <Text className="text-amber-900 text-sm font-semibold mb-1">
              No active accounts found
            </Text>
            <Text className="text-amber-800 text-xs mb-3">
              Create an account or cash wallet first before recording transactions.
            </Text>
            <ScalePressable
              onPress={() => navigation.navigate('AccountForm')}
              className="self-start px-4 py-2 rounded-xl"
              style={{ backgroundColor: colors.primary }}>
              <Text className="text-white text-xs font-semibold">Add Account</Text>
            </ScalePressable>
          </View>
        ) : null}

        {error ? (
          <View className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
            <Text className="text-red-700 text-sm">{error}</Text>
          </View>
        ) : null}

        {/* Segmented Type Selector */}
        <View
          className="flex-row p-1 rounded-2xl border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {(['expense', 'income', 'transfer'] as const).map((t) => {
            const active = type === t;
            const activeBg =
              t === 'expense'
                ? colors.expense
                : t === 'income'
                  ? colors.income
                  : colors.primary;
            return (
              <TouchableOpacity
                key={t}
                onPress={() => {
                  setType(t);
                  setCategoryId(null);
                  setSubcategoryId(null);
                }}
                className="flex-1 py-2.5 rounded-xl items-center"
                style={{ backgroundColor: active ? activeBg : 'transparent' }}>
                <Text
                  className="text-xs font-bold uppercase"
                  style={{ color: active ? '#FFFFFF' : colors.textMuted }}>
                  {t}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Amount Card */}
        <View
          className="rounded-2xl p-4 border items-center"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-xs uppercase font-semibold mb-1" style={{ color: colors.textMuted }}>
            Amount (INR)
          </Text>
          <View className="flex-row items-center">
            <Text className="text-3xl font-bold mr-1" style={{ color: colors.primary }}>
              ₹
            </Text>
            <TextInput
              value={amountInput}
              onChangeText={setAmountInput}
              placeholder="0.00"
              placeholderTextColor={colors.textSubtle}
              keyboardType="decimal-pad"
              className="text-3xl font-bold min-w-[120px] text-center"
              style={{ color: colors.text }}
            />
          </View>
        </View>

        {/* Source Account */}
        <View>
          <Text className="text-xs font-semibold uppercase mb-2" style={{ color: colors.textMuted }}>
            {type === 'transfer' ? 'From Account *' : 'Account *'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {accounts.map((acc) => {
                const active = accountId === acc.id;
                return (
                  <TouchableOpacity
                    key={acc.id}
                    onPress={() => setAccountId(acc.id)}
                    className="px-4 py-2 rounded-full border"
                    style={{
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: active ? '#FFFFFF' : colors.text }}>
                      {acc.nickname || acc.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Destination Account (Transfers only) */}
        {type === 'transfer' ? (
          <View>
            <Text className="text-xs font-semibold uppercase mb-2" style={{ color: colors.textMuted }}>
              To Account *
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {accounts
                  .filter((a) => a.id !== accountId)
                  .map((acc) => {
                    const active = toAccountId === acc.id;
                    return (
                      <TouchableOpacity
                        key={acc.id}
                        onPress={() => setToAccountId(acc.id)}
                        className="px-4 py-2 rounded-full border"
                        style={{
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        }}>
                        <Text
                          className="text-xs font-semibold"
                          style={{ color: active ? '#FFFFFF' : colors.text }}>
                          {acc.nickname || acc.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
              </View>
            </ScrollView>
          </View>
        ) : (
          <View>
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-xs font-semibold uppercase" style={{ color: colors.textMuted }}>
                Category
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Categories')}>
                <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
                  Manage
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {topCategories.map((cat) => {
                  const active = categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => {
                        setCategoryId(cat.id);
                        setSubcategoryId(null);
                      }}
                      className="px-3.5 py-2 rounded-full border flex-row items-center"
                      style={{
                        backgroundColor: active ? cat.color : colors.surface,
                        borderColor: active ? cat.color : colors.border,
                      }}>
                      <View
                        className="w-2.5 h-2.5 rounded-full mr-1.5"
                        style={{ backgroundColor: active ? '#FFFFFF' : cat.color }}
                      />
                      <Text
                        className="text-xs font-semibold"
                        style={{ color: active ? '#FFFFFF' : colors.text }}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {subcategories.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
                <View className="flex-row gap-2">
                  {subcategories.map((sub) => {
                    const active = subcategoryId === sub.id;
                    return (
                      <TouchableOpacity
                        key={sub.id}
                        onPress={() => setSubcategoryId(active ? null : sub.id)}
                        className="px-3 py-1.5 rounded-full border"
                        style={{
                          backgroundColor: active ? colors.primarySoft : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        }}>
                        <Text
                          className="text-xs"
                          style={{ color: active ? colors.primary : colors.textMuted }}>
                          {sub.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            ) : null}
          </View>
        )}

        {/* Merchant & Date */}
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
              {type === 'income' ? 'Payer / Source' : 'Merchant / Recipient'}
            </Text>
            <TextInput
              value={merchant}
              onChangeText={setMerchant}
              placeholder="e.g. Swiggy, Employer"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-3.5 py-3 text-sm"
              style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
            />
          </View>
          <View className="w-36">
            <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
              Date
            </Text>
            <TextInput
              value={dateStr}
              onChangeText={setDateStr}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-3.5 py-3 text-sm"
              style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
            />
          </View>
        </View>

        {/* Payment Method */}
        <View>
          <Text className="text-xs font-semibold uppercase mb-2" style={{ color: colors.textMuted }}>
            Payment Method
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm.value;
                return (
                  <TouchableOpacity
                    key={pm.value}
                    onPress={() => setPaymentMethod(pm.value)}
                    className="px-3.5 py-2 rounded-full border"
                    style={{
                      backgroundColor: active ? colors.primarySoft : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    }}>
                    <Text
                      className="text-xs font-semibold"
                      style={{ color: active ? colors.primary : colors.textMuted }}>
                      {pm.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Description / Reference / Receipt */}
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Description (optional)"
          placeholderTextColor={colors.textSubtle}
          className="rounded-xl border px-4 py-3 text-sm"
          style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
        />

        <TextInput
          value={referenceId}
          onChangeText={setReferenceId}
          placeholder="Reference / UTR number (optional)"
          placeholderTextColor={colors.textSubtle}
          className="rounded-xl border px-4 py-3 text-sm"
          style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
        />

        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Notes (optional)"
          placeholderTextColor={colors.textSubtle}
          multiline
          numberOfLines={2}
          className="rounded-xl border px-4 py-3 text-sm"
          style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
        />

        <TouchableOpacity
          onPress={() => void handleAttachReceipt()}
          className="rounded-xl border border-dashed px-4 py-3 flex-row items-center justify-center"
          style={{ borderColor: colors.border, backgroundColor: colors.surface }}>
          <Ionicons name="attach-outline" size={18} color={colors.primary} />
          <Text className="text-xs font-semibold ml-2" style={{ color: colors.primary }}>
            {attachmentPath ? 'Receipt Attached (Tap to Replace)' : 'Attach Receipt Photo (Optional)'}
          </Text>
        </TouchableOpacity>

        <ScalePressable
          onPress={() => void handleSubmit()}
          disabled={isSaving || accounts.length === 0}
          className="rounded-xl py-4 items-center mt-1"
          style={{
            backgroundColor: accounts.length === 0 ? colors.textSubtle : colors.primary,
          }}>
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white text-base font-bold">
              {existing ? 'Update Transaction' : 'Save Transaction'}
            </Text>
          )}
        </ScalePressable>
      </View>
    </ScreenWrapper>
  );
}
