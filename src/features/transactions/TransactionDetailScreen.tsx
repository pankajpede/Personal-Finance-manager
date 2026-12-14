import React from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import {
  useAccounts,
  useCategories,
  useFinanceMutations,
  useTransactions,
} from '../../hooks/useFinanceQueries';
import { useThemeColors } from '../../theme/colors';
import { formatINR } from '../../utils/money';
import { AnimatedSection, EmptyState, ScalePressable } from '../../components/common/AnimatedPrimitives';

export default function TransactionDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const transactionId: string = route.params?.transactionId;
  const colors = useThemeColors();

  const { data: transactions = [] } = useTransactions();
  const { data: accounts = [] } = useAccounts(true);
  const { data: categories = [] } = useCategories();
  const { deleteTransaction } = useFinanceMutations();

  const tx = transactions.find((t) => t.id === transactionId);
  if (!tx) {
    return (
      <ScreenWrapper title="Transaction">
        <View className="px-5 pt-8">
          <EmptyState
            icon="receipt-outline"
            title="Transaction Not Found"
            description="This transaction may have been deleted."
          />
        </View>
      </ScreenWrapper>
    );
  }

  const account = accounts.find((a) => a.id === tx.account_id);
  const toAccount = tx.to_account_id ? accounts.find((a) => a.id === tx.to_account_id) : null;
  const category = tx.category_id ? categories.find((c) => c.id === tx.category_id) : null;
  const subcategory = tx.subcategory_id ? categories.find((c) => c.id === tx.subcategory_id) : null;

  const amountColor =
    tx.type === 'income' ? colors.income : tx.type === 'expense' ? colors.expense : colors.transfer;

  const handleDelete = () => {
    Alert.alert(
      'Delete Transaction?',
      'Deleting this transaction will reverse its effect on your account balance.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteTransaction.mutateAsync(tx.id);
            navigation.goBack();
          },
        },
      ],
    );
  };

  const rows: Array<[string, string]> = [
    ['Type', tx.type.toUpperCase()],
    ['Account', account?.name ?? 'Unknown'],
    ...(toAccount ? ([['To Account', toAccount.name]] as Array<[string, string]>) : []),
    ...(category ? ([['Category', category.name]] as Array<[string, string]>) : []),
    ...(subcategory ? ([['Subcategory', subcategory.name]] as Array<[string, string]>) : []),
    ...(tx.merchant ? ([['Merchant / Recipient', tx.merchant]] as Array<[string, string]>) : []),
    ...(tx.payment_method
      ? ([['Payment Method', tx.payment_method.toUpperCase()]] as Array<[string, string]>)
      : []),
    ['Date', tx.transaction_date.slice(0, 10)],
    ['Source', tx.source.toUpperCase()],
    ...(tx.reference_id ? ([['Reference ID', tx.reference_id]] as Array<[string, string]>) : []),
    ...(tx.description ? ([['Description', tx.description]] as Array<[string, string]>) : []),
    ...(tx.notes ? ([['Notes', tx.notes]] as Array<[string, string]>) : []),
  ];

  return (
    <ScreenWrapper
      title="Transaction Details"
      headerRight={
        <TouchableOpacity
          onPress={() => navigation.navigate('TransactionForm', { transactionId: tx.id })}
          className="bg-white/20 px-3.5 py-2 rounded-full">
          <Text className="text-white text-xs font-semibold">Edit</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5">
        <AnimatedSection
          className="rounded-2xl p-6 border items-center mb-5"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-xs uppercase font-semibold mb-1" style={{ color: colors.textMuted }}>
            {tx.type}
          </Text>
          <Text className="text-3xl font-bold" style={{ color: amountColor }}>
            {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
            {formatINR(tx.amount)}
          </Text>
          {tx.attachment_path ? (
            <View className="flex-row items-center mt-2">
              <Ionicons name="attach-outline" size={14} color={colors.primary} />
              <Text className="text-xs ml-1" style={{ color: colors.primary }}>
                Receipt attached
              </Text>
            </View>
          ) : null}
        </AnimatedSection>

        <AnimatedSection
          delay={60}
          className="rounded-2xl border overflow-hidden mb-6"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {rows.map(([label, val]) => (
            <View
              key={label}
              className="flex-row items-center justify-between px-4 py-3.5 border-b"
              style={{ borderColor: colors.border }}>
              <Text className="text-xs font-medium" style={{ color: colors.textMuted }}>
                {label}
              </Text>
              <Text className="text-sm font-semibold max-w-[60%] text-right" style={{ color: colors.text }}>
                {val}
              </Text>
            </View>
          ))}
        </AnimatedSection>

        <ScalePressable
          onPress={handleDelete}
          className="rounded-xl py-4 items-center flex-row justify-center border"
          style={{ backgroundColor: colors.expenseSoft, borderColor: colors.expense }}>
          <Ionicons name="trash-outline" size={18} color={colors.expense} />
          <Text className="font-bold text-sm ml-2" style={{ color: colors.expense }}>
            Delete Transaction
          </Text>
        </ScalePressable>
      </View>
    </ScreenWrapper>
  );
}
