import React from 'react';
import { View } from 'react-native';
import { useThemeColors } from '../../theme/colors';
import { SkeletonBlock } from '../common/AnimatedPrimitives';

const InsightsSkeleton = () => {
  const colors = useThemeColors();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View className="pt-[60px] pb-14 px-6" style={{ backgroundColor: colors.primaryDark }}>
        <SkeletonBlock className="h-8 w-36 rounded opacity-30" />
      </View>

      <View
        className="flex-1 -mt-10 rounded-t-[30px] p-6"
        style={{ backgroundColor: colors.background }}>
        <SkeletonBlock className="h-56 w-full rounded-2xl mb-5" />
        {[1, 2, 3].map((i) => (
          <SkeletonBlock key={i} className="h-24 w-full rounded-2xl mb-4" />
        ))}
      </View>
    </View>
  );
};

export default InsightsSkeleton;
