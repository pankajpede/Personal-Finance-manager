import { PermissionsAndroid, Platform } from 'react-native';
import { AndroidSmsReader } from '../../../modules/android-sms-reader/src';
import type { RawSmsMessage } from './smsParser';

export interface SmsPermissionStatus {
  supported: boolean;
  nativeLinked: boolean;
  readGranted: boolean;
  receiveGranted: boolean;
}

export function isAndroidSmsSupported(): boolean {
  return Platform.OS === 'android';
}

export function isNativeSmsModuleLinked(): boolean {
  return Platform.OS === 'android' && Boolean(AndroidSmsReader);
}

/** Checks current READ_SMS and RECEIVE_SMS permission state without prompting the user. */
export async function getSmsPermissionStatus(): Promise<SmsPermissionStatus> {
  if (Platform.OS !== 'android') {
    return { supported: false, nativeLinked: false, readGranted: false, receiveGranted: false };
  }

  const [readGranted, receiveGranted] = await Promise.all([
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS),
    PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS),
  ]);

  return {
    supported: true,
    nativeLinked: Boolean(AndroidSmsReader),
    readGranted,
    receiveGranted,
  };
}

/** Requests READ_SMS and RECEIVE_SMS runtime permissions after user explanation. */
export async function requestSmsPermissions(): Promise<SmsPermissionStatus> {
  if (Platform.OS !== 'android') {
    return { supported: false, nativeLinked: false, readGranted: false, receiveGranted: false };
  }

  const results = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.READ_SMS,
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
  ]);

  return {
    supported: true,
    nativeLinked: Boolean(AndroidSmsReader),
    readGranted: results[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED,
    receiveGranted:
      results[PermissionsAndroid.PERMISSIONS.RECEIVE_SMS] === PermissionsAndroid.RESULTS.GRANTED,
  };
}

/** Reads recent Android SMS messages within the given day window via the native module. */
export async function readRecentAndroidSms(daysBack = 14, limit = 150): Promise<RawSmsMessage[]> {
  if (Platform.OS !== 'android' || !AndroidSmsReader) {
    throw new Error(
      'Native Android SMS reader is only available in an Android development/production build (not Expo Go or Web).',
    );
  }

  const sinceMs = Date.now() - daysBack * 24 * 60 * 60 * 1000;
  return AndroidSmsReader.readRecentSmsAsync(sinceMs, limit);
}

/** Subscribes to live incoming Android SMS events when native module & permission are active. */
export function subscribeIncomingSms(onMessage: (msg: RawSmsMessage) => void): () => void {
  if (Platform.OS !== 'android' || !AndroidSmsReader) {
    return () => undefined;
  }

  const subscription = AndroidSmsReader.addListener('onSmsReceived', (payload) => {
    onMessage({
      sender: payload.sender,
      body: payload.body,
      timestampMs: payload.timestampMs,
    });
  });

  return () => {
    subscription.remove();
  };
}
