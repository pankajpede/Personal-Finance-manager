import React, { useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { useAccounts } from '../../hooks/useFinanceQueries';
import { useThemeColors } from '../../theme/colors';
import { computeAccountSummary } from '../../utils/financeMath';
import { formatINR } from '../../utils/money';
import { getBankLogo } from '../../constants/bankLogos';
import {
  AnimatedFade,
  AnimatedSection,
  EmptyState,
  ScalePressable,
} from '../../components/common/AnimatedPrimitives';
import ActivitySkeleton from '../../components/skeletons/ActivitySkeleton';

const TYPE_LABELS: Record<string, string> = {
  savings: 'Savings Account',
  current: 'Current Account',
  cash: 'Cash Wallet',
  upi: 'UPI Linked',
  credit_card: 'Credit Card',
  digital_wallet: 'Digital Wallet',
  other: 'Other',
};

export default function AccountsOverviewScreen() {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const { data: accounts = [], isLoading } = useAccounts(true);
  const [showArchived, setShowArchived] = useState(false);

  if (isLoading && accounts.length === 0) {
    return <ActivitySkeleton />;
  }

  const visibleAccounts = showArchived
    ? accounts
    : accounts.filter((a) => a.status === 'active');

  const summary = computeAccountSummary(accounts);

  return (
    <ScreenWrapper
      title="Accounts"
      subtitle={`${summary.activeCount} active account(s)`}
      showBackButton={false}
      headerRight={
        <TouchableOpacity
          onPress={() => navigation.navigate('AccountForm')}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="add" size={18} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">Add</Text>
        </TouchableOpacity>
      }>
      <AnimatedFade className="px-5 pt-5">
        <AnimatedSection
          className="rounded-2xl p-5 mb-5 border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <Text className="text-xs uppercase font-semibold tracking-wider" style={{ color: colors.textMuted }}>
            Total Available Balance
          </Text>
          <Text className="text-3xl font-bold mt-1" style={{ color: colors.primary }}>
            {formatINR(summary.totalAvailableBalance)}
          </Text>
          {summary.totalCreditOutstanding > 0 ? (
            <Text className="text-xs mt-1.5" style={{ color: colors.expense }}>
              Credit Card Outstanding: {formatINR(summary.totalCreditOutstanding)}
            </Text>
          ) : null}
        </AnimatedSection>

        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-base font-bold" style={{ color: colors.text }}>
            Your Accounts & Wallets
          </Text>
          <TouchableOpacity onPress={() => setShowArchived((prev) => !prev)}>
            <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
              {showArchived ? 'Hide Archived' : 'Show Archived'}
            </Text>
          </TouchableOpacity>
        </View>

        {visibleAccounts.length === 0 ? (
          <EmptyState
            icon="wallet-outline"
            title="No Accounts Added Yet"
            description="Add your bank accounts, cash wallet, UPI reference, or credit cards to track balances in INR."
            actionLabel="Add First Account"
            onAction={() => navigation.navigate('AccountForm')}
          />
        ) : (
          <View className="gap-3">
            {visibleAccounts.map((account, idx) => {
              const logo = getBankLogo(account.bank_name ?? account.name);
              const isArchived = account.status === 'archived';
              return (
                <AnimatedSection key={account.id} delay={idx * 40}>
                  <ScalePressable
                    onPress={() => navigation.navigate('AccountDetail', { accountId: account.id })}
                    className="rounded-2xl p-4 border flex-row items-center justify-between"
                    style={{
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: isArchived ? 0.6 : 1,
                    }}>
                    <View className="flex-row items-center flex-1 mr-3">
                      <View
                        className="w-12 h-12 rounded-2xl items-center justify-center mr-3.5 overflow-hidden"
                        style={{ backgroundColor: colors.primarySoft }}>
                        {logo ? (
                          <Image source={logo} className="w-8 h-8" resizeMode="contain" />
                        ) : (
                          <Ionicons
                            name={account.type === 'cash' ? 'cash-outline' : 'card-outline'}
                            size={22}
                            color={colors.primary}
                          />
                        )}
                      </View>
                      <View className="flex-1">
                        <View className="flex-row items-center">
                          <Text
                            className="text-base font-bold mr-2"
                            style={{ color: colors.text }}
                            numberOfLines={1}>
                            {account.nickname || account.name}
                          </Text>
                          {isArchived ? (
                            <View className="px-2 py-0.5 rounded-full bg-gray-200">
                              <Text className="text-[10px] font-semibold text-gray-600">
                                Archived
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                          {TYPE_LABELS[account.type] ?? account.type}
                          {account.last_four ? ` · ••${account.last_four}` : ''}
                        </Text>
                      </View>
                    </View>

                    <View className="items-end">
                      <Text
                        className="text-base font-bold"
                        style={{
                          color:
                            account.current_balance < 0 ? colors.expense : colors.text,
                        }}>
                        {formatINR(account.current_balance)}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
                    </View>
                  </ScalePressable>
                </AnimatedSection>
              );
            })}
          </View>
        )}

        <View className="flex-row gap-3 mt-6">
          <ScalePressable
            onPress={() => navigation.navigate('Loans')}
            className="flex-1 rounded-2xl p-4 border flex-row items-center justify-between"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="business-outline" size={20} color={colors.primary} />
              <Text className="text-sm font-semibold ml-2.5" style={{ color: colors.text }}>
                Loans & EMIs
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
          </ScalePressable>

          <ScalePressable
            onPress={() => navigation.navigate('Investments')}
            className="flex-1 rounded-2xl p-4 border flex-row items-center justify-between"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="trending-up-outline" size={20} color={colors.income} />
              <Text className="text-sm font-semibold ml-2.5" style={{ color: colors.text }}>
                Investments
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textSubtle} />
          </ScalePressable>
        </View>
      </AnimatedFade>
    </ScreenWrapper>
  );
}
