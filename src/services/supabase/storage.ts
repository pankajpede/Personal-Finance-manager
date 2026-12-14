import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const CHUNK_SIZE = 1800;
const CHUNK_META_PREFIX = '__chunked__:';

/**
 * Splits oversized session payloads across multiple SecureStore entries so
 * Android/iOS 2048-byte SecureStore item limits are never exceeded.
 */
async function deleteChunks(key: string, count: number): Promise<void> {
  await Promise.all(
    Array.from({ length: count }, (_, idx) =>
      SecureStore.deleteItemAsync(`${key}.chunk_${idx}`),
    ),
  );
}

function getWebStorage(): Storage | null {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return window.localStorage;
  }
  return null;
}

export const expoSecureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return getWebStorage()?.getItem(key) ?? null;
    }

    const raw = await SecureStore.getItemAsync(key);
    if (!raw || !raw.startsWith(CHUNK_META_PREFIX)) {
      return raw;
    }

    const count = Number(raw.slice(CHUNK_META_PREFIX.length));
    if (!Number.isInteger(count) || count <= 0) {
      return null;
    }

    const parts = await Promise.all(
      Array.from({ length: count }, (_, idx) =>
        SecureStore.getItemAsync(`${key}.chunk_${idx}`),
      ),
    );

    if (parts.some((part) => part === null)) {
      return null;
    }

    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      getWebStorage()?.setItem(key, value);
      return;
    }

    const previous = await SecureStore.getItemAsync(key);
    if (previous?.startsWith(CHUNK_META_PREFIX)) {
      const prevCount = Number(previous.slice(CHUNK_META_PREFIX.length));
      if (Number.isInteger(prevCount) && prevCount > 0) {
        await deleteChunks(key, prevCount);
      }
    }

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }

    const chunks: string[] = [];
    for (let offset = 0; offset < value.length; offset += CHUNK_SIZE) {
      chunks.push(value.slice(offset, offset + CHUNK_SIZE));
    }

    await Promise.all(
      chunks.map((chunk, idx) =>
        SecureStore.setItemAsync(`${key}.chunk_${idx}`, chunk),
      ),
    );
    await SecureStore.setItemAsync(key, `${CHUNK_META_PREFIX}${chunks.length}`);
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      getWebStorage()?.removeItem(key);
      return;
    }

    const previous = await SecureStore.getItemAsync(key);
    if (previous?.startsWith(CHUNK_META_PREFIX)) {
      const prevCount = Number(previous.slice(CHUNK_META_PREFIX.length));
      if (Number.isInteger(prevCount) && prevCount > 0) {
        await deleteChunks(key, prevCount);
      }
    }

    await SecureStore.deleteItemAsync(key);
  },
};
