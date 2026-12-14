import React from 'react';
import { View } from 'react-native';
import { useThemeColors } from '../../theme/colors';
import { SkeletonBlock } from '../common/AnimatedPrimitives';

const ActivitySkeleton = () => {
  const colors = useThemeColors();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View className="pt-[60px] pb-14 px-6" style={{ backgroundColor: colors.primaryDark }}>
        <SkeletonBlock className="h-8 w-36 rounded opacity-30" />
      </View>

      <View
        className="flex-1 -mt-10 rounded-t-[30px] p-6"
        style={{ backgroundColor: colors.background }}>
        <View
          className="rounded-2xl p-3 border"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <View key={i} className="flex-row items-center py-3.5 px-2">
              <SkeletonBlock className="w-11 h-11 rounded-full mr-4" />
              <View className="flex-1">
                <SkeletonBlock className="h-4 w-3/5 rounded mb-2" />
                <SkeletonBlock className="h-3 w-2/5 rounded" />
              </View>
              <SkeletonBlock className="h-4 w-16 rounded" />
            </View>
          ))}
        </View>
      </View>
    </View>
  );
};

export default ActivitySkeleton;
