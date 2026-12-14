import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../screens/client-user/components/ScreenWrapper';
import { useAuthStore } from '../../store/authStore';
import { useFinanceMutations, useSmsImports } from '../../hooks/useFinanceQueries';
import {
  getSmsPermissionStatus,
  readRecentAndroidSms,
  requestSmsPermissions,
  type SmsPermissionStatus,
} from '../../services/sms/nativeSmsBridge';
import { useThemeColors } from '../../theme/colors';
import { AnimatedSection, ScalePressable } from '../../components/common/AnimatedPrimitives';

export default function SmsSettingsScreen() {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const profile = useAuthStore((s) => s.profile);
  const { updateProfile, ingestSms } = useFinanceMutations();
  const { data: pendingImports = [] } = useSmsImports('pending');

  const [permStatus, setPermStatus] = useState<SmsPermissionStatus>({
    supported: false,
    nativeLinked: false,
    readGranted: false,
    receiveGranted: false,
  });
  const [isScanning, setIsScanning] = useState(false);

  const smsEnabled = profile?.sms_detection_enabled ?? false;

  const refreshPermissions = async () => {
    const status = await getSmsPermissionStatus();
    setPermStatus(status);
    return status;
  };

  useEffect(() => {
    void refreshPermissions();
  }, []);

  const handleToggle = async (nextValue: boolean) => {
    if (!nextValue) {
      await updateProfile.mutateAsync({ sms_detection_enabled: false });
      return;
    }

    if (!permStatus.supported) {
      Alert.alert(
        'Android Only',
        'Automatic bank SMS detection is available on Android devices. Manual entry remains fully functional here.',
      );
      return;
    }

    Alert.alert(
      'How Bank SMS Detection Works',
      '• Messages are filtered and parsed locally on your phone.\n• OTPs, login codes, and promotional texts are ignored.\n• Your full SMS inbox is never uploaded to the cloud.\n• Detected transactions wait in a review queue until you confirm them.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue & Allow',
          onPress: async () => {
            const updated = await requestSmsPermissions();
            setPermStatus(updated);
            if (updated.readGranted || updated.receiveGranted) {
              await updateProfile.mutateAsync({ sms_detection_enabled: true });
            } else {
              Alert.alert(
                'Permission Denied',
                'SMS permission was not granted. You can enable it anytime in Android Settings, and manual entry remains fully available.',
              );
            }
          },
        },
      ],
    );
  };

  const handleScanRecent = async (daysBack: number) => {
    if (!permStatus.readGranted) {
      const updated = await requestSmsPermissions();
      setPermStatus(updated);
      if (!updated.readGranted) {
        Alert.alert('Permission Required', 'Grant READ_SMS permission to scan recent bank messages.');
        return;
      }
    }

    try {
      setIsScanning(true);
      const messages = await readRecentAndroidSms(daysBack, 200);
      const result = await ingestSms.mutateAsync(messages);
      Alert.alert(
        'Scan Complete',
        `Detected ${result.imported} new transaction(s), skipped ${result.duplicates} duplicate(s), and ignored ${result.ignored} non-transaction/OTP/promo message(s).`,
        result.imported > 0
          ? [{ text: 'Review Now', onPress: () => navigation.navigate('SmsReview') }]
          : undefined,
      );
    } catch (e) {
      Alert.alert('SMS Scan Unavailable', e instanceof Error ? e.message : 'Unable to scan SMS');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <ScreenWrapper
      title="SMS Detection"
      subtitle="Local-first bank alert parsing"
      headerRight={
        <TouchableOpacity
          onPress={() => navigation.navigate('SmsReview')}
          className="bg-white/20 px-3.5 py-2 rounded-full">
          <Text className="text-white text-xs font-semibold">
            Queue ({pendingImports.length})
          </Text>
        </TouchableOpacity>
      }>
      <View className="px-5 pt-5 gap-4">
        {/* Privacy Guarantee Card */}
        <AnimatedSection
          className="rounded-2xl p-5 border"
          style={{ backgroundColor: colors.primarySoft, borderColor: colors.primary }}>
          <View className="flex-row items-center mb-2">
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
            <Text className="text-sm font-bold ml-2" style={{ color: colors.primary }}>
              Privacy-First Local Processing
            </Text>
          </View>
          <Text className="text-xs leading-5" style={{ color: colors.text }}>
            • Only bank/financial transaction alerts are processed locally.{'\n'}
            • OTPs, authentication codes, and promotional SMS are discarded.{'\n'}
            • Full SMS inbox & raw message bodies are never uploaded.{'\n'}
            • You confirm, edit, or reject every detected transaction before saving.
          </Text>
        </AnimatedSection>

        {/* Enable Toggle & Status */}
        <AnimatedSection
          delay={50}
          className="rounded-2xl border overflow-hidden"
          style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
          <View
            className="flex-row items-center justify-between px-4 py-3.5 border-b"
            style={{ borderColor: colors.border }}>
            <View className="flex-1 mr-3">
              <Text className="text-base font-bold" style={{ color: colors.text }}>
                Enable SMS Detection
              </Text>
              <Text className="text-xs mt-0.5" style={{ color: colors.textMuted }}>
                Automatically detect incoming bank debit & credit alerts
              </Text>
            </View>
            <Switch
              value={smsEnabled}
              onValueChange={(v) => void handleToggle(v)}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View className="px-4 py-3.5 gap-1.5">
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Platform: {permStatus.supported ? 'Android' : 'Non-Android (manual entry active)'}
            </Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Native Module:{' '}
              {permStatus.nativeLinked
                ? 'Linked (Dev/Production Build)'
                : 'Requires Android Dev/Release Build (expo-dev-client)'}
            </Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>
              Permissions: READ_SMS {permStatus.readGranted ? 'Granted' : 'Not granted'} ·
              RECEIVE_SMS {permStatus.receiveGranted ? 'Granted' : 'Not granted'}
            </Text>
          </View>
        </AnimatedSection>

        {/* Scan & Review Actions */}
        <AnimatedSection delay={100} className="gap-3">
          <ScalePressable
            disabled={isScanning || !permStatus.nativeLinked}
            onPress={() => void handleScanRecent(14)}
            className="rounded-xl py-3.5 px-4 flex-row items-center justify-center"
            style={{
              backgroundColor: permStatus.nativeLinked ? colors.primary : colors.textSubtle,
            }}>
            {isScanning ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="scan-outline" size={18} color="#FFFFFF" />
                <Text className="text-white font-bold text-sm ml-2">
                  Scan Last 14 Days Bank SMS
                </Text>
              </>
            )}
          </ScalePressable>

          <ScalePressable
            onPress={() => navigation.navigate('SmsReview')}
            className="rounded-xl py-3.5 px-4 border flex-row items-center justify-between"
            style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <View className="flex-row items-center">
              <Ionicons name="checkmark-done-outline" size={18} color={colors.primary} />
              <Text className="text-sm font-semibold ml-2.5" style={{ color: colors.text }}>
                Open SMS Review Queue
              </Text>
            </View>
            <View
              className="px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: colors.primarySoft }}>
              <Text className="text-xs font-bold" style={{ color: colors.primary }}>
                {pendingImports.length} pending
              </Text>
            </View>
          </ScalePressable>
        </AnimatedSection>
      </View>
    </ScreenWrapper>
  );
}
