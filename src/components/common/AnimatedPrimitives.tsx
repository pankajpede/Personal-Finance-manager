import React, { type ReactNode, useEffect } from 'react';
import { Pressable, Text, View, type PressableProps, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColors } from '../../theme/colors';

interface ScalePressableProps extends PressableProps {
  children: ReactNode;
  className?: string;
  scaleTo?: number;
}

/** Pressable wrapper with subtle Reanimated spring scale feedback. */
export const ScalePressable = ({
  children,
  className,
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  ...rest
}: ScalePressableProps) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        className={className}
        onPressIn={(e) => {
          scale.value = withSpring(scaleTo, { damping: 18, stiffness: 320 });
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          scale.value = withSpring(1, { damping: 16, stiffness: 280 });
          onPressOut?.(e);
        }}
        {...rest}>
        {children}
      </Pressable>
    </Animated.View>
  );
};

interface AnimatedSectionProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  style?: ViewStyle;
}

/** Smooth staggered entrance container for cards and sections. */
export const AnimatedSection = ({
  children,
  delay = 0,
  className,
  style,
}: AnimatedSectionProps) => (
  <Animated.View
    entering={FadeInDown.delay(delay).duration(320).easing(Easing.out(Easing.cubic))}
    className={className}
    style={style}>
    {children}
  </Animated.View>
);

/** Smooth fade-in wrapper for loaded content transitions. */
export const AnimatedFade = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <Animated.View entering={FadeIn.duration(220)} className={className}>
    {children}
  </Animated.View>
);

/** Shimmering skeleton block built on Reanimated UI-thread animations. */
export const SkeletonBlock = ({
  className,
  style,
}: {
  className?: string;
  style?: ViewStyle;
}) => {
  const colors = useThemeColors();
  const opacity = useSharedValue(0.35);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.85, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      className={className}
      style={[{ backgroundColor: colors.skeletonBase }, animStyle, style]}
    />
  );
};

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Consistent, accessible empty state card with optional CTA. */
export const EmptyState = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) => {
  const colors = useThemeColors();

  return (
    <AnimatedSection className="items-center justify-center py-10 px-6 rounded-2xl border" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
      <View
        className="w-16 h-16 rounded-full items-center justify-center mb-4"
        style={{ backgroundColor: colors.primarySoft }}>
        <Ionicons name={icon} size={30} color={colors.primary} />
      </View>
      <Text className="text-base font-bold text-center mb-1.5" style={{ color: colors.text }}>
        {title}
      </Text>
      <Text className="text-sm text-center leading-5" style={{ color: colors.textMuted }}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <ScalePressable
          onPress={onAction}
          className="mt-5 px-5 py-2.5 rounded-xl"
          style={{ backgroundColor: colors.primary }}>
          <Text className="text-white font-semibold text-sm">{actionLabel}</Text>
        </ScalePressable>
      ) : null}
    </AnimatedSection>
  );
};
