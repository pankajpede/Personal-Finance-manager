import React from 'react';
import { View } from 'react-native';
import { useThemeColors } from '../../theme/colors';
import { SkeletonBlock } from '../common/AnimatedPrimitives';

const ProfileSkeleton = () => {
  const colors = useThemeColors();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View
        className="pt-[60px] pb-14 px-6 items-center"
        style={{ backgroundColor: colors.primaryDark }}>
        <SkeletonBlock className="w-24 h-24 rounded-full mb-4 opacity-30" />
        <SkeletonBlock className="h-6 w-40 rounded mb-2 opacity-30" />
        <SkeletonBlock className="h-4 w-32 rounded opacity-30" />
      </View>

      <View
        className="flex-1 -mt-10 rounded-t-[30px] p-6 overflow-hidden"
        style={{ backgroundColor: colors.background }}>
        {[1, 2, 3, 4].map((i) => (
          <SkeletonBlock key={i} className="h-16 w-full rounded-2xl mb-4" />
        ))}
      </View>
    </View>
  );
};

export default ProfileSkeleton;
