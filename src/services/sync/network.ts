import * as Network from 'expo-network';

/** Determines whether the device currently has usable internet connectivity. */
export async function checkIsOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return Boolean(state.isConnected && state.isInternetReachable !== false);
  } catch {
    return false;
  }
}

/** Subscribes to device connectivity transitions. Returns an unsubscribe callback. */
export function subscribeToNetworkStatus(onChange: (isOnline: boolean) => void): () => void {
  const subscription = Network.addNetworkStateListener((state) => {
    const online = Boolean(state.isConnected && state.isInternetReachable !== false);
    onChange(online);
  });

  return () => {
    subscription.remove();
  };
}
