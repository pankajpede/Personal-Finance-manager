import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { useAccounts, useFinanceMutations } from '../../hooks/useFinanceQueries';
import { accountFormSchema } from '../../schemas/domain';
import type { AccountType } from '../../types/domain';
import { INDIAN_BANKS } from '../../constants/bankLogos';
import { useThemeColors } from '../../theme/colors';
import { parseRupeesToPaise } from '../../utils/money';
import { ScalePressable } from '../../components/common/AnimatedPrimitives';

const ACCOUNT_TYPES: Array<{ value: AccountType; label: string }> = [
  { value: 'savings', label: 'Savings' },
  { value: 'current', label: 'Current' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'digital_wallet', label: 'Wallet' },
  { value: 'other', label: 'Other' },
];

export default function AccountFormScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const accountId: string | undefined = route.params?.accountId;
  const colors = useThemeColors();

  const { data: accounts = [] } = useAccounts(true);
  const existing = accounts.find((a) => a.id === accountId);
  const { createAccount, updateAccount } = useFinanceMutations();

  const [name, setName] = useState(existing?.name ?? '');
  const [nickname, setNickname] = useState(existing?.nickname ?? '');
  const [type, setType] = useState<AccountType>(existing?.type ?? 'savings');
  const [bankName, setBankName] = useState(existing?.bank_name ?? '');
  const [lastFour, setLastFour] = useState(existing?.last_four ?? '');
  const [openingBalance, setOpeningBalance] = useState(
    existing ? (existing.opening_balance / 100).toFixed(2) : '0',
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (existing) {
      setName(existing.name);
      setNickname(existing.nickname ?? '');
      setType(existing.type);
      setBankName(existing.bank_name ?? '');
      setLastFour(existing.last_four ?? '');
      setOpeningBalance((existing.opening_balance / 100).toFixed(2));
    }
  }, [existing]);

  const isSaving = createAccount.isPending || updateAccount.isPending;

  const handleSave = async () => {
    setError(null);
    let paise = 0;
    try {
      paise = parseRupeesToPaise(openingBalance || '0');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid opening balance');
      return;
    }

    const parsed = accountFormSchema.safeParse({
      name,
      nickname,
      type,
      bank_name: bankName,
      last_four: lastFour,
      opening_balance_paise: paise,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check account fields');
      return;
    }

    try {
      if (existing) {
        await updateAccount.mutateAsync({ accountId: existing.id, input: parsed.data });
      } else {
        await createAccount.mutateAsync(parsed.data);
      }
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save account');
    }
  };

  return (
    <ScreenWrapper title={existing ? 'Edit Account' : 'Add Account'}>
      <View className="px-5 pt-5 gap-4">
        {error ? (
          <View className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
            <Text className="text-red-700 text-sm">{error}</Text>
          </View>
        ) : null}

        <View>
          <Text className="text-xs font-semibold uppercase mb-2" style={{ color: colors.textMuted }}>
            Account Type
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {ACCOUNT_TYPES.map((item) => {
                const active = type === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    onPress={() => setType(item.value)}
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
            </View>
          </ScrollView>
        </View>

        <View>
          <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
            Account Name *
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="e.g. HDFC Savings"
            placeholderTextColor={colors.textSubtle}
            className="rounded-xl border px-4 py-3 text-base"
            style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
          />
        </View>

        <View>
          <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
            Nickname (Optional)
          </Text>
          <TextInput
            value={nickname}
            onChangeText={setNickname}
            placeholder="e.g. Salary Account"
            placeholderTextColor={colors.textSubtle}
            className="rounded-xl border px-4 py-3 text-base"
            style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
          />
        </View>

        <View>
          <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
            Bank / Provider
          </Text>
          <TextInput
            value={bankName}
            onChangeText={setBankName}
            placeholder="e.g. HDFC Bank, SBI, Cash"
            placeholderTextColor={colors.textSubtle}
            className="rounded-xl border px-4 py-3 text-base mb-2"
            style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {INDIAN_BANKS.slice(0, 8).map((bank) => (
                <TouchableOpacity
                  key={bank}
                  onPress={() => setBankName(bank)}
                  className="px-3 py-1.5 rounded-full border"
                  style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
                  <Text className="text-xs" style={{ color: colors.textMuted }}>
                    {bank.replace(' Bank', '')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
              Opening Balance (₹)
            </Text>
            <TextInput
              value={openingBalance}
              onChangeText={setOpeningBalance}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 text-base font-semibold"
              style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
            />
          </View>
          <View className="w-32">
            <Text className="text-xs font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
              Last 4 Digits
            </Text>
            <TextInput
              value={lastFour}
              onChangeText={(t) => setLastFour(t.replace(/[^0-9]/g, '').slice(0, 4))}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="1234"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 text-base"
              style={{ backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }}
            />
          </View>
        </View>

        <Text className="text-xs" style={{ color: colors.textSubtle }}>
          Security note: Never enter full account numbers, PINs, OTPs, or banking passwords.
        </Text>

        <ScalePressable
          onPress={() => void handleSave()}
          disabled={isSaving}
          className="rounded-xl py-4 items-center mt-2"
          style={{ backgroundColor: colors.primary }}>
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="text-white text-base font-bold">
              {existing ? 'Save Changes' : 'Create Account'}
            </Text>
          )}
        </ScalePressable>
      </View>
    </ScreenWrapper>
  );
}
