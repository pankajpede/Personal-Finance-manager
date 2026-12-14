import React, { ReactNode } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useThemeColors } from '../../../theme/colors';

interface ScreenWrapperProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  showBackButton?: boolean;
  headerRight?: ReactNode;
  headerBottom?: ReactNode;
  scrollEnabled?: boolean;
}

const ScreenWrapper: React.FC<ScreenWrapperProps> = ({
  title,
  subtitle,
  children,
  showBackButton = true,
  headerRight,
  headerBottom,
  scrollEnabled = true,
}) => {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <StatusBar style="light" />

      {/* Header Section */}
      <View
        className="pt-[56px] pb-14 px-6 relative"
        style={{ backgroundColor: '#0A66C2' }}>
        <View className="flex-row items-center mb-2">
          {showBackButton ? (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              hitSlop={10}
              className="mr-3 w-9 h-9 rounded-full bg-white/15 items-center justify-center">
              <Ionicons name="chevron-back" size={22} color="white" />
            </TouchableOpacity>
          ) : null}
          <View className="flex-1">
            <Text className="text-white text-2xl font-bold" numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text className="text-white/80 text-xs mt-0.5" numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {headerRight ? <View>{headerRight}</View> : null}
        </View>
        {headerBottom ? <View className="mt-3">{headerBottom}</View> : null}
      </View>

      {/* Content Section with Rounded Sheet Overlap */}
      <View
        className="flex-1 -mt-8 rounded-t-[28px] overflow-hidden"
        style={{ backgroundColor: colors.background }}>
        {scrollEnabled ? (
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 110 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        ) : (
          <View className="flex-1">{children}</View>
        )}
      </View>
    </View>
  );
};

export default ScreenWrapper;
