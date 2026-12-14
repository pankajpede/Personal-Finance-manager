export default {
  expo: {
    name: 'Finance Manager',
    slug: 'finance-manager',
    scheme: 'finance-manager',
    version: '1.0.0',
    userInterfaceStyle: 'automatic',
    newArchEnabled: true,
    android: {
      package: 'com.financemanager.app',
    },
    ios: {
      bundleIdentifier: 'com.financemanager.app',
    },
    plugins: [
      [
        'expo-dev-client',
        {
          addPlayStoreMessage: true,
        },
      ],
      'expo-secure-store',
      'expo-sqlite',
      './plugins/withAndroidSmsPermissions',
    ],
    extra: {
      eas: {
        projectId: '08c9efea-c058-4ea2-88e6-39462575523b',
      },
    },
  },
};
