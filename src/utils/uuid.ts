import * as Crypto from 'expo-crypto';

/** Generates an offline-safe RFC 4122 v4 UUID on the device. */
export function generateUuid(): string {
  return Crypto.randomUUID();
}
