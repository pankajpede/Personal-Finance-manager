import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import ScreenWrapper from '../components/ScreenWrapper';
import { useAuthStore } from '../../../store/authStore';
import { useSyncStore } from '../../../store/syncStore';
import {
  useAccounts,
  useCategories,
  useFinanceMutations,
  useTransactions,
} from '../../../hooks/useFinanceQueries';
import { useThemeColors } from '../../../theme/colors';
import { exportJsonBackup, exportTransactionsCsv } from '../../../services/exportService';
import { AnimatedSection, ScalePressable } from '../../../components/common/AnimatedPrimitives';

const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'] as const;
const THEMES = ['system', 'light', 'dark'] as const;

const ProfileScreen = () => {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const signOut = useAuthStore((state) => state.signOut);

  const isOnline = useSyncStore((state) => state.isOnline);
  const isSyncing = useSyncStore((state) => state.isSyncing);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const failedCount = useSyncStore((state) => state.failedCount);
  const lastSyncedAt = useSyncStore((state) => state.lastSyncedAt);
  const syncNow = useSyncStore((state) => state.syncNow);

  const { data: accounts = [] } = useAccounts(true);
  const { data: categories = [] } = useCategories();
  const { data: transactions = [] } = useTransactions();
  const { updateProfile } = useFinanceMutations();

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [nameInput, setNameInput] = useState(profile?.full_name ?? '');

  const displayName = profile?.full_name?.trim() || 'Personal Account';
  const displaySubtitle = user?.email ?? 'Not signed in';
  const currentTheme = (profile?.theme_preference as 'light' | 'dark' | 'system') ?? 'system';
  const currentDateFormat = profile?.date_format ?? 'DD/MM/YYYY';
  const notificationsEnabled = profile?.notifications_enabled ?? true;

  const getSyncSubtitle = () => {
    if (isSyncing) return 'Syncing with Supabase...';
    if (!isOnline) {
      return pendingCount + failedCount > 0
        ? `Offline · ${pendingCount + failedCount} pending`
        : 'Offline mode';
    }
    if (failedCount > 0) return `${failedCount} change(s) failed · Tap to retry`;
    if (pendingCount > 0) return `${pendingCount} change(s) waiting · Tap to sync`;
    if (lastSyncedAt) {
      const formatted = new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      return `Up to date · Last synced ${formatted}`;
    }
    return 'Tap to sync with Supabase';
  };

  const handleSaveName = async () => {
    await updateProfile.mutateAsync({ full_name: nameInput.trim() });
    setEditProfileOpen(false);
  };

  const handleCycleTheme = () => {
    const idx = THEMES.indexOf(currentTheme);
    const next = THEMES[(idx + 1) % THEMES.length];
    void updateProfile.mutateAsync({ theme_preference: next });
  };

  const handleCycleDateFormat = () => {
    const idx = DATE_FORMATS.indexOf(currentDateFormat as (typeof DATE_FORMATS)[number]);
    const next = DATE_FORMATS[(idx + 1) % DATE_FORMATS.length];
    void updateProfile.mutateAsync({ date_format: next });
  };

  const handleExportData = () => {
    Alert.alert('Export Financial Data', 'Choose export format:', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'CSV Transactions',
        onPress: () => void exportTransactionsCsv(transactions, accounts, categories),
      },
      {
        text: 'JSON Backup',
        onPress: () =>
          void exportJsonBackup({
            exportedAt: new Date().toISOString(),
            accounts,
            categories,
            transactions,
          }),
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
            navigation.reset({ index: 0, routes: [{ name: 'AuthLanding' }] });
          } catch (err) {
            Alert.alert(
              'Sign Out Error',
              err instanceof Error ? err.message : 'Unable to log out right now.',
            );
          }
        },
      },
    ]);
  };

  return (
    <ScreenWrapper title="Profile & Settings" showBackButton={false}>
      <View className="px-5 pt-5 gap-5">
        {/* User Identity Card */}
        <AnimatedSection
          className="rounded-2xl p-5 border flex-row items-center justify-between"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <View className="flex-row items-center flex-1 mr-3">
            <View
              className="w-16 h-16 rounded-full items-center justify-center mr-4"
              style={{ backgroundColor: colors.primarySoft }}>
              <Ionicons name="person-outline" size={30} color={colors.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-lg font-bold" style={{ color: colors.text }} numberOfLines={1}>
                {displayName}
              </Text>
              <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }} numberOfLines={1}>
                {displaySubtitle}
              </Text>
              <Text className="text-[11px] mt-1 font-medium" style={{ color: colors.primary }}>
                Currency: {profile?.currency ?? 'INR'}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => {
              setNameInput(profile?.full_name ?? '');
              setEditProfileOpen(true);
            }}
            className="px-3 py-1.5 rounded-full"
            style={{ backgroundColor: colors.primarySoft }}>
            <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
              Edit
            </Text>
          </TouchableOpacity>
        </AnimatedSection>

        {/* Financial Modules Shortcut Group */}
        <AnimatedSection
          delay={50}
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          {(
            [
              ['Categories', 'Categories & Subcategories', 'pricetags-outline'],
              ['Budgets', 'Monthly Budgets', 'pie-chart-outline'],
              ['Bills', 'Bills & Recurring Payments', 'calendar-outline'],
              ['SavingsGoals', 'Savings Goals', 'flag-outline'],
              ['Loans', 'Loans & EMIs', 'business-outline'],
              ['Investments', 'Investments', 'trending-up-outline'],
            ] as const
          ).map(([route, label, icon]) => (
            <TouchableOpacity
              key={route}
              onPress={() => navigation.navigate(route)}
              className="flex-row items-center justify-between px-4 py-3.5 border-b"
              style={{ borderColor: colors.border }}>
              <View className="flex-row items-center">
                <View
                  className="w-9 h-9 rounded-full items-center justify-center mr-3"
                  style={{ backgroundColor: colors.primarySoft }}>
                  <Ionicons name={icon} size={18} color={colors.primary} />
                </View>
                <Text className="text-sm font-semibold" style={{ color: colors.text }}>
                  {label}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
            </TouchableOpacity>
          ))}
        </AnimatedSection>

        {/* Preferences & Sync Group */}
        <AnimatedSection
          delay={90}
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <TouchableOpacity
            onPress={handleCycleTheme}
            className="flex-row items-center justify-between px-4 py-3.5 border-b"
            style={{ borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="contrast-outline" size={20} color={colors.primary} />
              <Text className="text-sm font-medium ml-3" style={{ color: colors.text }}>
                Theme Preference
              </Text>
            </View>
            <Text className="text-xs font-semibold uppercase" style={{ color: colors.primary }}>
              {currentTheme}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleCycleDateFormat}
            className="flex-row items-center justify-between px-4 py-3.5 border-b"
            style={{ borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="today-outline" size={20} color={colors.primary} />
              <Text className="text-sm font-medium ml-3" style={{ color: colors.text }}>
                Date Format
              </Text>
            </View>
            <Text className="text-xs font-semibold" style={{ color: colors.primary }}>
              {currentDateFormat}
            </Text>
          </TouchableOpacity>

          <View
            className="flex-row items-center justify-between px-4 py-2.5 border-b"
            style={{ borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="notifications-outline" size={20} color={colors.primary} />
              <Text className="text-sm font-medium ml-3" style={{ color: colors.text }}>
                Alerts & Reminders
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={(val) => void updateProfile.mutateAsync({ notifications_enabled: val })}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <TouchableOpacity
            onPress={() => {
              if (user?.id) void syncNow(user.id);
            }}
            className="flex-row items-center justify-between px-4 py-3.5 border-b"
            style={{ borderColor: colors.border }}>
            <View className="flex-row items-center flex-1 mr-2">
              <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />
              <View className="ml-3 flex-1">
                <Text className="text-sm font-medium" style={{ color: colors.text }}>
                  Cloud Sync & Backup
                </Text>
                <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                  {getSyncSubtitle()}
                </Text>
              </View>
            </View>
            {isSyncing ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="refresh-outline" size={18} color={colors.primary} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleExportData}
            className="flex-row items-center justify-between px-4 py-3.5 border-b"
            style={{ borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="download-outline" size={20} color={colors.primary} />
              <Text className="text-sm font-medium ml-3" style={{ color: colors.text }}>
                Export Data (CSV / JSON)
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('SmsSettings')}
            className="flex-row items-center justify-between px-4 py-3.5 border-b"
            style={{ borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.primary} />
              <Text className="text-sm font-medium ml-3" style={{ color: colors.text }}>
                SMS Transaction Detection
              </Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-xs mr-1.5" style={{ color: profile?.sms_detection_enabled ? colors.income : colors.textSubtle }}>
                {profile?.sms_detection_enabled ? 'On' : 'Off'}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              Alert.alert(
                'Privacy & Security',
                'All records are protected by Supabase Row Level Security (RLS), encrypted auth tokens via Android Keystore, and zero banking passwords/PINs are ever stored.',
              )
            }
            className="flex-row items-center justify-between px-4 py-3.5">
            <View className="flex-row items-center">
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
              <Text className="text-sm font-medium ml-3" style={{ color: colors.text }}>
                Privacy & Security
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
          </TouchableOpacity>
        </AnimatedSection>

        <ScalePressable
          onPress={handleLogout}
          className="p-4 rounded-2xl flex-row items-center justify-center mb-8"
          style={{ backgroundColor: colors.expenseSoft }}>
          <Ionicons name="log-out-outline" size={20} color={colors.expense} />
          <Text className="font-semibold ml-2" style={{ color: colors.expense }}>
            Log Out
          </Text>
        </ScalePressable>
      </View>

      <Modal visible={editProfileOpen} transparent animationType="fade">
        <View className="flex-1 justify-center bg-black/50 px-6">
          <View className="rounded-2xl p-6" style={{ backgroundColor: colors.surface }}>
            <Text className="text-lg font-bold mb-3" style={{ color: colors.text }}>
              Update Profile Name
            </Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Your name"
              placeholderTextColor={colors.textSubtle}
              className="rounded-xl border px-4 py-3 mb-4"
              style={{ borderColor: colors.border, color: colors.text }}
            />
            <View className="flex-row gap-3">
              <ScalePressable
                onPress={() => setEditProfileOpen(false)}
                className="flex-1 py-3 rounded-xl border items-center"
                style={{ borderColor: colors.border }}>
                <Text style={{ color: colors.textMuted }}>Cancel</Text>
              </ScalePressable>
              <ScalePressable
                onPress={() => void handleSaveName()}
                className="flex-1 py-3 rounded-xl items-center"
                style={{ backgroundColor: colors.primary }}>
                <Text className="text-white font-semibold">Save</Text>
              </ScalePressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
};

export default ProfileScreen;
