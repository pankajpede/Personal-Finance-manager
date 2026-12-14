import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Rect } from 'react-native-svg';
import { useThemeColors } from '../../theme/colors';
import { formatINR, type Paise } from '../../utils/money';
import type { CategoryBreakdownItem } from '../../utils/financeMath';

interface DonutProps {
  items: readonly CategoryBreakdownItem[];
  totalPaise: Paise;
  centerLabel?: string;
}

/** SVG donut chart summarizing category spending distribution. */
export const DonutBreakdownChart = ({
  items,
  totalPaise,
  centerLabel = 'Total Spent',
}: DonutProps) => {
  const colors = useThemeColors();
  const size = 160;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const topItems = items.slice(0, 6);
  let cumulativeFraction = 0;

  return (
    <View className="items-center">
      <View className="relative items-center justify-center" style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={colors.border}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {totalPaise > 0
              ? topItems.map((item) => {
                  const fraction = item.amount / totalPaise;
                  const dashLength = Math.max(0, fraction * circumference);
                  const dashOffset = -cumulativeFraction * circumference;
                  cumulativeFraction += fraction;

                  return (
                    <Circle
                      key={item.categoryId ?? item.name}
                      cx={size / 2}
                      cy={size / 2}
                      r={radius}
                      stroke={item.color}
                      strokeWidth={strokeWidth}
                      strokeDasharray={`${dashLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="butt"
                      fill="none"
                    />
                  );
                })
              : null}
          </G>
        </Svg>
        <View className="absolute items-center px-3">
          <Text className="text-[11px] font-medium" style={{ color: colors.textMuted }}>
            {centerLabel}
          </Text>
          <Text
            className="text-sm font-bold text-center mt-0.5"
            style={{ color: colors.text }}
            numberOfLines={1}>
            {formatINR(totalPaise, { showDecimals: false })}
          </Text>
        </View>
      </View>

      <View className="w-full mt-4 gap-2.5">
        {topItems.map((item) => (
          <View key={item.categoryId ?? item.name} className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 mr-2">
              <View
                className="w-3 h-3 rounded-full mr-2.5"
                style={{ backgroundColor: item.color }}
              />
              <Text className="text-sm font-medium flex-1" style={{ color: colors.text }} numberOfLines={1}>
                {item.name}
              </Text>
            </View>
            <Text className="text-xs mr-2" style={{ color: colors.textMuted }}>
              {item.percentage}%
            </Text>
            <Text className="text-sm font-semibold" style={{ color: colors.text }}>
              {formatINR(item.amount, { showDecimals: false })}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

export interface MonthlyBarDatum {
  label: string;
  income: Paise;
  expense: Paise;
}

/** Dual-bar SVG chart comparing Income vs Expense across months. */
export const IncomeExpenseBarChart = ({ data }: { data: readonly MonthlyBarDatum[] }) => {
  const colors = useThemeColors();
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.income, d.expense]),
  );

  const chartHeight = 120;
  const barWidth = 12;

  return (
    <View>
      <View className="flex-row items-end justify-between px-1" style={{ height: chartHeight + 28 }}>
        {data.map((item) => {
          const incomeH = Math.max(4, Math.round((item.income / maxVal) * chartHeight));
          const expenseH = Math.max(4, Math.round((item.expense / maxVal) * chartHeight));

          return (
            <View key={item.label} className="items-center flex-1">
              <Svg width={barWidth * 2 + 6} height={chartHeight}>
                <Rect
                  x={0}
                  y={chartHeight - incomeH}
                  width={barWidth}
                  height={incomeH}
                  rx={4}
                  fill={colors.income}
                />
                <Rect
                  x={barWidth + 4}
                  y={chartHeight - expenseH}
                  width={barWidth}
                  height={expenseH}
                  rx={4}
                  fill={colors.expense}
                />
              </Svg>
              <Text className="text-[11px] mt-1.5 font-medium" style={{ color: colors.textMuted }}>
                {item.label}
              </Text>
            </View>
          );
        })}
      </View>

      <View className="flex-row justify-center gap-6 mt-3">
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: colors.income }} />
          <Text className="text-xs font-medium" style={{ color: colors.textMuted }}>
            Income
          </Text>
        </View>
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: colors.expense }} />
          <Text className="text-xs font-medium" style={{ color: colors.textMuted }}>
            Expense
          </Text>
        </View>
      </View>
    </View>
  );
};
