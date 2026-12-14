import * as Crypto from 'expo-crypto';

/** Hashes a canonical SMS metadata seed into a privacy-preserving SHA-256 fingerprint. */
export async function computeSmsFingerprint(seed: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, seed);
}
