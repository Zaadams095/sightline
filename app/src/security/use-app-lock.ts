import * as LocalAuthentication from 'expo-local-authentication';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { useT } from '@/i18n/use-t';
import { useApp } from '@/state/store';

/** "Face ID", "Touch ID", or on Android "fingerprint or face", for labels about the app lock. */
export function useBiometricName(): string {
  const t = useT();
  const [appleName, setAppleName] = useState('Face ID');
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    void LocalAuthentication.supportedAuthenticationTypesAsync().then((types) => {
      setAppleName(types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) ? 'Face ID' : 'Touch ID');
    });
  }, []);
  return Platform.OS === 'android' ? t.home.settings.bioAndroid : appleName;
}

/**
 * The app lock's on/off switch, shared by Settings and Settings → Privacy & lock. Turning it on
 * first asks for Face ID / Touch ID (or the passcode), so nobody locks themselves out.
 */
export function useAppLockToggle(): [boolean, (on: boolean) => Promise<void>] {
  const prompt = useT().settings.security.turnOnPrompt;
  const lockEnabled = useApp((s) => s.security.lockEnabled);
  const set = useApp((s) => s.setSecurity);
  const toggle = async (on: boolean) => {
    if (!on) return set({ lockEnabled: false });
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: prompt });
    if (res.success) set({ lockEnabled: true });
  };
  return [lockEnabled, toggle];
}
