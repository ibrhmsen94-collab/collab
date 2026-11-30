import * as Google from 'expo-auth-session/providers/google';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { api, errKey } from '../services/api';
import { useApp } from '../store';
import { Body, Button } from './kit';

const IDS = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || undefined,
};

export const googleConfigured = Platform.OS === 'ios' ? !!IDS.iosClientId : Platform.OS === 'android' ? !!IDS.androidClientId : !!IDS.webClientId;

/** Yalnızca platformun istemci kimliği tanımlıysa bağlanır (yoksa hook hata fırlatır). */
export function GoogleButton() {
  const app = useApp();
  const [req, res, prompt] = Google.useIdTokenAuthRequest(IDS);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (res?.type !== 'success') return;
    const idToken = res.params.id_token;
    if (!idToken) return;
    // Kimlik jetonu sunucuda Google anahtarlarıyla doğrulanır; uygulama yalnızca sunucu oturumunu saklar
    api.google(idToken)
      .then((r) => app.signIn({ token: r.token, kind: 'google', name: r.name }))
      .catch((e) => setErr(app.t(errKey(e))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [res]);
  return (
    <>
      <Button testID="google-signin" label={`G  ${app.t('prof.google')}`} disabled={!req} onPress={() => { setErr(null); prompt(); }} />
      {err && <Body muted>{err}</Body>}
    </>
  );
}
