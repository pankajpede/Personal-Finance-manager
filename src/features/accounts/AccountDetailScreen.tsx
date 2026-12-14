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

export default function AccountDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const accountId: string = route.params?.accountId;
  const colors = useThemeColors();

  const { data: accounts = [] } = useAccounts(true);
  const { data: categories = [] } = useCategories();
  const { data: transactions = [] } = useTransactions({ accountId });
  const { updateAccount } = useFinanceMutations();

  const account = accounts.find((a) => a.id === accountId);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  if (!account) {
    return (
      <ScreenWrapper title="Account">
        <View className="px-5 pt-8">
          <EmptyState
            icon="wallet-outline"
            title="Account Not Found"
            description="This account may have been removed."
          />
        </View>
      </ScreenWrapper>
    );
  }

  const isArchived = account.status === 'archived';

  const handleToggleArchive = () => {
    Alert.alert(
      isArchived ? 'Restore Account?' : 'Archive Account?',
      isArchived
        ? 'Restoring makes this account active for transactions and dashboard totals.'
        : 'Archived accounts stay in history but are excluded from active balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isArchived ? 'Restore' : 'Archive',
          onPress: () =>
            void updateAccount.mutateAsync({
              accountId: account.id,
              input: { status: isArchived ? 'active' : 'archived' },
            }),
        },
      ],
    );
  };

  return (
    <ScreenWrapper
      title={account.nickname || account.name}
      subtitle={account.bank_name || account.type}
      headerRight={
        <TouchableOpacity
          onPress={() => navigation.navigate('AccountForm', { accountId: account.id })}
          className="bg-white/20 px-3.5 py-2 rounded-full">
          <Text className="text-white text-xs font-semibold">Edit</Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5">
        <AnimatedSection
          className="rounded-2xl p-5 border mb-4"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-xs uppercase font-semibold" style={{ color: colors.textMuted }}>
            Current Balance
          </Text>
          <Text className="text-3xl font-bold mt-1" style={{ color: colors.primary }}>
            {formatINR(account.current_balance)}
          </Text>
          <Text className="text-xs mt-1" style={{ color: colors.textMuted }}>
            Opening: {formatINR(account.opening_balance)}
            {account.last_four ? ` · ••${account.last_four}` : ''}
          </Text>

          <View className="flex-row gap-3 mt-4">
            <ScalePressable
              onPress={() =>
                navigation.navigate('TransactionForm', {
                  initialType: 'transfer',
                  initialAccountId: account.id,
                })
              }
              className="flex-1 py-2.5 rounded-xl items-center flex-row justify-center"
              style={{ backgroundColor: colors.primary }}>
              <Ionicons name="swap-horizontal" size={16} color="white" />
              <Text className="text-white text-xs font-semibold ml-1.5">Transfer</Text>
            </ScalePressable>

            <ScalePressable
              onPress={handleToggleArchive}
              className="flex-1 py-2.5 rounded-xl items-center border flex-row justify-center"
              style={{ borderColor: colors.border }}>
              <Ionicons
                name={isArchived ? 'refresh-outline' : 'archive-outline'}
                size={16}
                color={colors.textMuted}
              />
              <Text className="text-xs font-semibold ml-1.5" style={{ color: colors.textMuted }}>
                {isArchived ? 'Restore' : 'Archive'}
              </Text>
            </ScalePressable>
          </View>
        </AnimatedSection>

        <Text className="text-base font-bold mb-3" style={{ color: colors.text }}>
          Transaction History ({transactions.length})
        </Text>

        {transactions.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="No Transactions Yet"
            description="Transactions recorded for this account will show here."
            actionLabel="Record Transaction"
            onAction={() =>
              navigation.navigate('TransactionForm', { initialAccountId: account.id })
            }
          />
        ) : (
          <View
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            {transactions.map((tx) => {
              const cat = tx.category_id ? categoryMap.get(tx.category_id) : undefined;
              const isIncomingTransfer = tx.type === 'transfer' && tx.to_account_id === account.id;
              const isPositive = tx.type === 'income' || isIncomingTransfer;
              return (
                <TouchableOpacity
                  key={tx.id}
                  onPress={() => navigation.navigate('TransactionDetail', { transactionId: tx.id })}
                  className="flex-row items-center justify-between px-4 py-3.5 border-b"
                  style={{ borderColor: colors.border }}>
                  <View className="flex-1 mr-3">
                    <Text className="text-sm font-semibold" style={{ color: colors.text }} numberOfLines={1}>
                      {tx.merchant || tx.description || cat?.name || tx.type}
                    </Text>
                    <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                      {tx.transaction_date.slice(0, 10)} · {tx.type}
                    </Text>
                  </View>
                  <Text
                    className="text-sm font-bold"
                    style={{
                      color:
                        tx.type === 'transfer'
                          ? colors.transfer
                          : isPositive
                            ? colors.income
                            : colors.expense,
                    }}>
                    {isPositive ? '+' : '-'}
                    {formatINR(tx.amount)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </ScreenWrapper>
  );
}
