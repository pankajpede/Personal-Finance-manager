import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export interface DashboardTransactionItem {
  id: string;
  title: string;
  amount: number;
  type: 'income' | 'expense' | 'transfer';
  icon?: string;
}

const TransactionItem = ({ item }: { item: DashboardTransactionItem }) => {
  const isIncome = item.type === 'income';
  const amountColor = isIncome ? 'text-green-600' : 'text-red-500';
  const formattedAmount = `${isIncome ? '+' : '-'}₹${(Math.abs(item.amount) / 100).toFixed(2)}`;

  return (
    <TouchableOpacity className="flex-row items-center justify-between py-4 px-6 border-b border-gray-50 last:border-0">
      <View className="flex-row items-center">
        <View className="w-12 h-12 rounded-full items-center justify-center bg-gray-100 mr-4">
          <Ionicons name={(item.icon as any) || 'list-outline'} size={24} color="#0A66C2" />
        </View>
        <Text className="text-gray-800 font-semibold text-base">{item.title}</Text>
      </View>
      <View className="flex-row items-center">
        <Text className={`font-bold text-base mr-2 ${amountColor}`}>{formattedAmount}</Text>
        <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
      </View>
    </TouchableOpacity>
  );
};

const TransactionList = ({ data }: { data: DashboardTransactionItem[] }) => {
  return (
    <View className="flex-1 px-6 mt-6">
      <View className="flex-row justify-between items-center mb-4">
        <Text className="text-lg font-bold text-gray-800">Recent Transactions</Text>
      </View>
      <View className="bg-white rounded-[10px] p-4 mb-24 border border-[#e8ebf3]">
        {data.length === 0 ? (
          <View className="items-center py-6">
            <Ionicons name="receipt-outline" size={32} color="#94a3b8" />
            <Text className="text-gray-500 text-sm mt-2">No recent transactions yet.</Text>
          </View>
        ) : (
          data.map((item) => <TransactionItem key={item.id} item={item} />)
        )}
      </View>
    </View>
  );
};

export default TransactionList;
