import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

// İsteğe bağlı cihaz kimlik doğrulaması: sunucu, cihaz kimliği + son kullanma zamanını HMAC-SHA256 ile imzalar.
// Kullanıcı hesabı değildir; cihaz bazlı hız sınırı ve kötüye kullanımı zorlaştırmak içindir.

const b64url = (b: Buffer) => b.toString('base64url');

export function signDeviceToken(secret: string, deviceId: string, expMs: number): string {
  const payload = `v1.${deviceId}.${expMs}`;
  return `${payload}.${b64url(createHmac('sha256', secret).update(payload).digest())}`;
}

export function issueDeviceToken(secret: string, now = Date.now(), ttlMs = 30 * 86_400_000) {
  const deviceId = randomUUID();
  const expiresAt = now + ttlMs;
  return { deviceId, token: signDeviceToken(secret, deviceId, expiresAt), expiresAt };
}

const DEVICE_RE = /^[0-9a-f-]{36}$/;

export function verifyDeviceToken(secret: string, token: string | undefined, now = Date.now()): { deviceId: string } | null {
  if (!token || token.length > 200) return null;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  const [, deviceId, expStr, sig] = parts;
  if (!DEVICE_RE.test(deviceId) || !/^\d{1,16}$/.test(expStr)) return null;
  if (Number(expStr) < now) return null;
  const expected = Buffer.from(signDeviceToken(secret, deviceId, Number(expStr)).split('.')[3]);
  const got = Buffer.from(sig);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) return null;
  return { deviceId };
}
