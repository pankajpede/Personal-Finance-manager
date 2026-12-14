import React from 'react';
import { View } from 'react-native';
import { useThemeColors } from '../../theme/colors';
import { SkeletonBlock } from '../common/AnimatedPrimitives';

const DashboardSkeleton = () => {
  const colors = useThemeColors();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View
        className="pt-[60px] pb-24 rounded-b-[36px] px-6"
        style={{ backgroundColor: colors.primaryDark }}>
        <View className="flex-row justify-between items-center mb-2">
          <SkeletonBlock className="flex-1 h-10 rounded-full mr-4 opacity-30" />
          <SkeletonBlock className="w-9 h-9 rounded-full opacity-30" />
        </View>
      </View>

      <View className="-mt-16 mx-6 mb-5">
        <View
          className="rounded-2xl p-5 border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <SkeletonBlock className="h-3.5 w-36 rounded mb-3" />
          <SkeletonBlock className="h-9 w-48 rounded mb-4" />
          <View className="flex-row justify-between">
            <SkeletonBlock className="h-12 w-[47%] rounded-xl" />
            <SkeletonBlock className="h-12 w-[47%] rounded-xl" />
          </View>
        </View>
      </View>

      <View className="px-6">
        <SkeletonBlock className="h-6 w-40 rounded mb-4" />
        <View className="flex-row mb-6">
          <SkeletonBlock className="w-40 h-28 rounded-xl mr-4" />
          <SkeletonBlock className="w-40 h-28 rounded-xl" />
        </View>
        <SkeletonBlock className="h-52 w-full rounded-2xl mb-4" />
        <SkeletonBlock className="h-40 w-full rounded-2xl" />
      </View>
    </View>
  );
};

export default DashboardSkeleton;
