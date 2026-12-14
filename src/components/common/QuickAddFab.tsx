import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  FadeIn,
  FadeInUp,
  FadeOut,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { TransactionType } from '../../types/domain';
import { useThemeColors } from '../../theme/colors';
import { ScalePressable } from './AnimatedPrimitives';

interface FabAction {
  type: TransactionType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}

/**
 * Prominent animated speed-dial FAB overlaid on the 5-tab navigator
 * for one-tap Expense, Income, and Transfer Money entry.
 */
export const QuickAddFab = () => {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const [isOpen, setIsOpen] = useState(false);
  const rotation = useSharedValue(0);

  const actions: FabAction[] = [
    {
      type: 'transfer',
      label: 'Transfer Money',
      icon: 'swap-horizontal-outline',
      color: '#0A66C2',
    },
    {
      type: 'income',
      label: 'Add Income',
      icon: 'arrow-down-outline',
      color: '#16A34A',
    },
    {
      type: 'expense',
      label: 'Add Expense',
      icon: 'arrow-up-outline',
      color: '#DC2626',
    },
  ];

  const toggleOpen = () => {
    const next = !isOpen;
    setIsOpen(next);
    rotation.value = withSpring(next ? 45 : 0, { damping: 16, stiffness: 260 });
  };

  const closeAndNavigate = (type: TransactionType) => {
    setIsOpen(false);
    rotation.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
    navigation.navigate('TransactionForm', { initialType: type });
  };

  const plusStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {isOpen ? (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(150)}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 23, 42, 0.45)' }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={toggleOpen} />
        </Animated.View>
      ) : null}

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          right: 20,
          bottom: 108,
          alignItems: 'flex-end',
        }}>
        {isOpen ? (
          <View className="mb-3 items-end gap-2.5" pointerEvents="box-none">
            {actions.map((action, index) => (
              <Animated.View
                key={action.type}
                entering={FadeInUp.delay(index * 40).duration(200)}
                exiting={FadeOutDown.duration(140)}>
                <ScalePressable
                  onPress={() => closeAndNavigate(action.type)}
                  className="flex-row items-center rounded-full pl-4 pr-2.5 py-2 shadow-lg border"
                  style={{
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    elevation: 6,
                  }}>
                  <Text className="text-sm font-bold mr-3" style={{ color: colors.text }}>
                    {action.label}
                  </Text>
                  <View
                    className="w-10 h-10 rounded-full items-center justify-center"
                    style={{ backgroundColor: action.color }}>
                    <Ionicons name={action.icon} size={20} color="#FFFFFF" />
                  </View>
                </ScalePressable>
              </Animated.View>
            ))}
          </View>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.9}
          accessibilityLabel="Quick add transaction"
          accessibilityRole="button"
          onPress={toggleOpen}
          style={{
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: '#0A66C2',
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 8,
            shadowColor: '#0A66C2',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.35,
            shadowRadius: 8,
          }}>
          <Animated.View style={plusStyle}>
            <Ionicons name="add" size={30} color="#FFFFFF" />
          </Animated.View>
        </TouchableOpacity>
      </View>
    </View>
  );
};
