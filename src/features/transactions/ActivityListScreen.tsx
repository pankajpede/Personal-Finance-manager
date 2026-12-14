import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { SyncStatusBanner } from '../../components/common/SyncStatusBanner';
import { useAccounts, useCategories, useTransactions } from '../../hooks/useFinanceQueries';
import type { DateRangePreset, TransactionFilters, TransactionType } from '../../types/domain';
import { getDateRangeBounds } from '../../utils/financeMath';
import { formatINR } from '../../utils/money';
import { useThemeColors } from '../../theme/colors';
import {
  AnimatedFade,
  AnimatedSection,
  EmptyState,
  ScalePressable,
} from '../../components/common/AnimatedPrimitives';
import ActivitySkeleton from '../../components/skeletons/ActivitySkeleton';

const TYPE_FILTERS: Array<{ value: TransactionType | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
];

const SORT_OPTIONS: Array<{ value: NonNullable<TransactionFilters['sortBy']>; label: string }> = [
  { value: 'date_desc', label: 'Newest' },
  { value: 'date_asc', label: 'Oldest' },
  { value: 'amount_desc', label: 'Highest ₹' },
  { value: 'amount_asc', label: 'Lowest ₹' },
];

export default function ActivityListScreen() {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [accountId, setAccountId] = useState<string | undefined>(undefined);
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [datePreset, setDatePreset] = useState<DateRangePreset | 'all'>('all');
  const [sortBy, setSortBy] = useState<NonNullable<TransactionFilters['sortBy']>>('date_desc');
  const [showFilters, setShowFilters] = useState(false);

  const dateBounds = useMemo(() => {
    if (datePreset === 'all') return null;
    return getDateRangeBounds(datePreset);
  }, [datePreset]);

  const filters: TransactionFilters = {
    search,
    type: typeFilter,
    accountId,
    categoryId,
    startIso: dateBounds?.startIso,
    endIso: dateBounds?.endIso,
    sortBy,
  };

  const { data: transactions = [], isLoading } = useTransactions(filters);
  const { data: accounts = [] } = useAccounts(true);
  const { data: categories = [] } = useCategories();

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  if (isLoading && transactions.length === 0) {
    return <ActivitySkeleton />;
  }

  return (
    <ScreenWrapper
      title="Activity"
      subtitle={`${transactions.length} transaction(s)`}
      showBackButton={false}
      headerRight={
        <TouchableOpacity
          onPress={() => setShowFilters((p) => !p)}
          className="flex-row items-center bg-white/20 px-3.5 py-2 rounded-full">
          <Ionicons name="options-outline" size={16} color="white" />
          <Text className="text-white text-xs font-semibold ml-1">Filter</Text>
        </TouchableOpacity>
      }
      headerBottom={
        <View className="bg-white/20 rounded-full flex-row items-center px-4 py-2">
          <Ionicons name="search" size={18} color="white" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search merchant, note, reference..."
            placeholderTextColor="rgba(255,255,255,0.75)"
            className="flex-1 ml-2 text-white text-sm"
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color="white" />
            </TouchableOpacity>
          ) : null}
        </View>
      }>
      <SyncStatusBanner />

      <AnimatedFade className="px-4 pt-4">
        {/* Type Pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3">
          <View className="flex-row gap-2">
            {TYPE_FILTERS.map((item) => {
              const active = typeFilter === item.value;
              return (
                <TouchableOpacity
                  key={item.value}
                  onPress={() => setTypeFilter(item.value)}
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

        {/* Expandable Filter Panel */}
        {showFilters ? (
          <AnimatedSection
            className="rounded-2xl p-4 border mb-4 gap-3"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <View>
              <Text className="text-[11px] font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
                Sort By
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {SORT_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setSortBy(opt.value)}
                      className="px-3 py-1.5 rounded-full border"
                      style={{
                        backgroundColor: sortBy === opt.value ? colors.primarySoft : 'transparent',
                        borderColor: sortBy === opt.value ? colors.primary : colors.border,
                      }}>
                      <Text
                        className="text-xs font-medium"
                        style={{ color: sortBy === opt.value ? colors.primary : colors.textMuted }}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>

            <View>
              <Text className="text-[11px] font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
                Period
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {(
                    [
                      ['all', 'All Time'],
                      ['this_month', 'This Month'],
                      ['last_month', 'Last Month'],
                      ['last_3_months', '3 Months'],
                      ['this_year', 'This Year'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <TouchableOpacity
                      key={val}
                      onPress={() => setDatePreset(val)}
                      className="px-3 py-1.5 rounded-full border"
                      style={{
                        backgroundColor: datePreset === val ? colors.primarySoft : 'transparent',
                        borderColor: datePreset === val ? colors.primary : colors.border,
                      }}>
                      <Text
                        className="text-xs font-medium"
                        style={{ color: datePreset === val ? colors.primary : colors.textMuted }}>
                        {lbl}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>

            {accounts.length > 0 ? (
              <View>
                <Text className="text-[11px] font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
                  Account
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    <TouchableOpacity
                      onPress={() => setAccountId(undefined)}
                      className="px-3 py-1.5 rounded-full border"
                      style={{
                        backgroundColor: !accountId ? colors.primarySoft : 'transparent',
                        borderColor: !accountId ? colors.primary : colors.border,
                      }}>
                      <Text className="text-xs" style={{ color: !accountId ? colors.primary : colors.textMuted }}>
                        All Accounts
                      </Text>
                    </TouchableOpacity>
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
                          className="text-xs"
                          style={{ color: accountId === acc.id ? colors.primary : colors.textMuted }}>
                          {acc.nickname || acc.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            ) : null}

            {categories.length > 0 ? (
              <View>
                <Text className="text-[11px] font-semibold uppercase mb-1.5" style={{ color: colors.textMuted }}>
                  Category
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    <TouchableOpacity
                      onPress={() => setCategoryId(undefined)}
                      className="px-3 py-1.5 rounded-full border"
                      style={{
                        backgroundColor: !categoryId ? colors.primarySoft : 'transparent',
                        borderColor: !categoryId ? colors.primary : colors.border,
                      }}>
                      <Text className="text-xs" style={{ color: !categoryId ? colors.primary : colors.textMuted }}>
                        All Categories
                      </Text>
                    </TouchableOpacity>
                    {categories
                      .filter((c) => !c.parent_id)
                      .map((cat) => (
                        <TouchableOpacity
                          key={cat.id}
                          onPress={() => setCategoryId(cat.id)}
                          className="px-3 py-1.5 rounded-full border"
                          style={{
                            backgroundColor: categoryId === cat.id ? colors.primarySoft : 'transparent',
                            borderColor: categoryId === cat.id ? colors.primary : colors.border,
                          }}>
                          <Text
                            className="text-xs"
                            style={{ color: categoryId === cat.id ? colors.primary : colors.textMuted }}>
                            {cat.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>
                </ScrollView>
              </View>
            ) : null}
          </AnimatedSection>
        ) : null}

        {transactions.length === 0 ? (
          <EmptyState
            icon="swap-vertical-outline"
            title="No Transactions Found"
            description="Record an expense, income, or transfer between your accounts to see your activity here."
            actionLabel="Add Transaction"
            onAction={() => navigation.navigate('TransactionForm')}
          />
        ) : (
          <View
            className="rounded-2xl border overflow-hidden"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            {transactions.map((tx, idx) => {
              const account = accountMap.get(tx.account_id);
              const toAccount = tx.to_account_id ? accountMap.get(tx.to_account_id) : undefined;
              const category = tx.category_id ? categoryMap.get(tx.category_id) : undefined;
              const amountColor =
                tx.type === 'income'
                  ? colors.income
                  : tx.type === 'expense'
                    ? colors.expense
                    : colors.transfer;

              const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
              const subtitle =
                tx.type === 'transfer'
                  ? `${account?.name ?? 'Account'} → ${toAccount?.name ?? 'Account'}`
                  : `${category?.name ?? 'Uncategorized'} · ${account?.name ?? 'Account'}`;

              return (
                <AnimatedSection key={tx.id} delay={Math.min(idx * 25, 250)}>
                  <ScalePressable
                    onPress={() => navigation.navigate('TransactionDetail', { transactionId: tx.id })}
                    className="flex-row items-center justify-between px-4 py-3.5 border-b"
                    style={{ borderColor: colors.border }}>
                    <View className="flex-row items-center flex-1 mr-3">
                      <View
                        className="w-11 h-11 rounded-full items-center justify-center mr-3"
                        style={{
                          backgroundColor:
                            tx.type === 'income'
                              ? colors.incomeSoft
                              : tx.type === 'expense'
                                ? colors.expenseSoft
                                : colors.transferSoft,
                        }}>
                        <Ionicons
                          name={
                            tx.type === 'income'
                              ? 'arrow-down-outline'
                              : tx.type === 'expense'
                                ? 'arrow-up-outline'
                                : 'swap-horizontal-outline'
                          }
                          size={20}
                          color={amountColor}
                        />
                      </View>
                      <View className="flex-1">
                        <Text
                          className="text-sm font-semibold"
                          style={{ color: colors.text }}
                          numberOfLines={1}>
                          {tx.merchant || tx.description || category?.name || tx.type}
                        </Text>
                        <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }} numberOfLines={1}>
                          {subtitle} · {tx.transaction_date.slice(0, 10)}
                        </Text>
                      </View>
                    </View>
                    <View className="items-end">
                      <Text className="text-sm font-bold" style={{ color: amountColor }}>
                        {sign}
                        {formatINR(tx.amount)}
                      </Text>
                      {tx.sync_status === 'pending' ? (
                        <Text className="text-[10px]" style={{ color: colors.warning }}>
                          Pending sync
                        </Text>
                      ) : null}
                    </View>
                  </ScalePressable>
                </AnimatedSection>
              );
            })}
          </View>
        )}
      </AnimatedFade>
    </ScreenWrapper>
  );
}
