import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const AccountSummary = () => {
  return (
    <View className="flex-1 px-4 py-4">
      <Text className="text-lg font-bold text-gray-800 mb-3">Monthly Snapshot</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6 -mx-4 px-4">
        <View className="bg-white p-4 rounded-[10px] mr-4 w-40 shadow-sm border border-[#e8ebf3]">
          <View className="w-10 h-10 bg-blue-50 rounded-full items-center justify-center mb-3">
            <Ionicons name="wallet-outline" size={20} color="#0A66C2" />
          </View>
          <Text className="text-gray-500 text-xs mb-1">Total Balance</Text>
          <Text className="text-lg font-bold text-[#0A66C2]">₹0.00</Text>
        </View>

        <View className="bg-white p-4 rounded-[10px] mr-4 w-40 shadow-sm border border-[#e8ebf3]">
          <View className="w-10 h-10 bg-green-50 rounded-full items-center justify-center mb-3">
            <Ionicons name="trending-up" size={20} color="#16a34a" />
          </View>
          <Text className="text-gray-500 text-xs mb-1">Monthly Income</Text>
          <Text className="text-lg font-bold text-[#0A66C2]">₹0.00</Text>
        </View>

        <View className="bg-white p-4 rounded-[10px] mr-4 w-40 shadow-sm border border-[#e8ebf3]">
          <View className="w-10 h-10 bg-orange-50 rounded-full items-center justify-center mb-3">
            <Ionicons name="pie-chart-outline" size={20} color="#f97316" />
          </View>
          <Text className="text-gray-500 text-xs mb-1">Monthly Expenses</Text>
          <Text className="text-lg font-bold text-[#0A66C2]">₹0.00</Text>
        </View>
      </ScrollView>

      <Text className="text-lg font-bold text-gray-800 mb-3">Account Overview</Text>
      <View className="bg-white rounded-[10px] p-6 mb-6 border border-[#e8ebf3] items-center">
        <Ionicons name="card-outline" size={32} color="#94a3b8" />
        <Text className="text-gray-500 text-sm mt-2 text-center">
          No accounts configured yet.
        </Text>
      </View>
    </View>
  );
};

export default AccountSummary;
