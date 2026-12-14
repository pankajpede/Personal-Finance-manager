import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeSmsPayload {
  sender: string;
  body: string;
  timestampMs: number;
}

interface AndroidSmsReaderNativeModule {
  readRecentSmsAsync(sinceTimestampMs: number, limit: number): Promise<NativeSmsPayload[]>;
  addListener(
    eventName: 'onSmsReceived',
    listener: (payload: NativeSmsPayload) => void,
  ): { remove: () => void };
}

export const AndroidSmsReader =
  requireOptionalNativeModule<AndroidSmsReaderNativeModule>('AndroidSmsReader');
