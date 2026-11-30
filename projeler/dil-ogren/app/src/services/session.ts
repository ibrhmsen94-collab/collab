import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Oturum jetonu: mobilde şifreli SecureStore (Keychain/Keystore); webde yalnızca sekme ömrü (sessionStorage). */
const KEY = 'lingofox.session';

export interface StoredSession { token: string; kind: 'google' | 'guest'; name: string | null }

export async function loadSession(): Promise<StoredSession | null> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.sessionStorage?.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export async function saveSession(s: StoredSession | null): Promise<void> {
  const raw = s ? JSON.stringify(s) : null;
  if (Platform.OS === 'web') {
    if (raw) globalThis.sessionStorage?.setItem(KEY, raw); else globalThis.sessionStorage?.removeItem(KEY);
    return;
  }
  if (raw) await SecureStore.setItemAsync(KEY, raw, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  else await SecureStore.deleteItemAsync(KEY);
}
