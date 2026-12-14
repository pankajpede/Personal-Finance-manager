import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../components/ScreenWrapper';
import { useFinanceMutations, useNotifications } from '../../../hooks/useFinanceQueries';
import { useThemeColors } from '../../../theme/colors';
import { AnimatedSection, EmptyState } from '../../../components/common/AnimatedPrimitives';

const NotificationsScreen = () => {
  const colors = useThemeColors();
  const { data: notifications = [] } = useNotifications();
  const { markNotificationRead } = useFinanceMutations();

  return (
    <ScreenWrapper title="Notifications" subtitle={`${notifications.filter((n) => !n.is_read).length} unread`}>
      <View className="px-5 pt-5 gap-3">
        {notifications.length === 0 ? (
          <EmptyState
            icon="notifications-off-outline"
            title="You're All Caught Up"
            description="Budget alerts, bill reminders, EMI reminders, and SMS detection alerts will appear here."
          />
        ) : (
          notifications.map((item, idx) => (
            <AnimatedSection key={item.id} delay={idx * 25}>
              <TouchableOpacity
                onPress={() => {
                  if (!item.is_read) {
                    void markNotificationRead.mutateAsync(item.id);
                  }
                }}
                className="rounded-2xl p-4 border flex-row items-start"
                style={{
                  backgroundColor: item.is_read ? colors.surface : colors.primarySoft,
                  borderColor: colors.border,
                }}>
                <View
                  className="w-10 h-10 rounded-full items-center justify-center mr-3 mt-0.5"
                  style={{ backgroundColor: colors.surface }}>
                  <Ionicons
                    name={item.type === 'budget_alert' ? 'warning-outline' : 'notifications-outline'}
                    size={20}
                    color={item.type === 'budget_alert' ? colors.warning : colors.primary}
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold" style={{ color: colors.text }}>
                    {item.title}
                  </Text>
                  <Text className="text-xs mt-1 leading-4" style={{ color: colors.textMuted }}>
                    {item.body}
                  </Text>
                  <Text className="text-[10px] mt-1.5" style={{ color: colors.textSubtle }}>
                    {item.created_at.slice(0, 10)}
                  </Text>
                </View>
              </TouchableOpacity>
            </AnimatedSection>
          ))
        )}
      </View>
    </ScreenWrapper>
  );
};

export default NotificationsScreen;
