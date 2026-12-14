/* eslint-disable @typescript-eslint/no-require-imports */
const { withAndroidManifest } = require('expo/config-plugins');

const SMS_PERMISSIONS = [
  'android.permission.READ_SMS',
  'android.permission.RECEIVE_SMS',
];

/**
 * Ensures READ_SMS and RECEIVE_SMS permissions are present in AndroidManifest.xml during prebuild.
 */
module.exports = function withAndroidSmsPermissions(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    const existing = manifest['uses-permission'] ?? [];

    for (const perm of SMS_PERMISSIONS) {
      const alreadyAdded = existing.some(
        (entry) => entry?.$?.['android:name'] === perm,
      );
      if (!alreadyAdded) {
        existing.push({ $: { 'android:name': perm } });
      }
    }

    manifest['uses-permission'] = existing;
    return modConfig;
  });
};
