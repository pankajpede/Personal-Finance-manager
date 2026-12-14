import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const CashFlow = () => {
  return (
    <View className="flex-1 px-4 py-4">
      <View className="bg-white rounded-[10px] p-5 mb-6 shadow-sm border border-[#e8ebf3]">
        <View className="flex-row justify-between mb-4">
          <View>
            <Text className="text-gray-400 text-xs uppercase mb-1">Income</Text>
            <Text className="text-green-600 font-bold text-lg">+₹0.00</Text>
          </View>
          <View className="items-end">
            <Text className="text-gray-400 text-xs uppercase mb-1">Expenses</Text>
            <Text className="text-red-500 font-bold text-lg">-₹0.00</Text>
          </View>
        </View>
        <View className="bg-blue-50 p-4 rounded-xl items-center">
          <Text className="text-blue-600 text-xs uppercase mb-1">Net Savings</Text>
          <Text className="text-[#0A66C2] font-bold text-2xl">₹0.00</Text>
        </View>
      </View>

      <View className="bg-white rounded-[10px] p-6 border border-[#e8ebf3] items-center">
        <Ionicons name="bar-chart-outline" size={32} color="#94a3b8" />
        <Text className="text-gray-500 text-sm mt-2 text-center">
          Cash flow analytics will appear once you record transactions.
        </Text>
      </View>
    </View>
  );
};

export default CashFlow;
