export interface Config {
  sessionSecret: Uint8Array;
  googleClientIds: string[];
  allowedOrigins: string[];
  adminToken: string | null;
  allowGuest: boolean;
  dailyLimitUser: number;
  dailyLimitGuest: number;
  port: number;
  trustProxy: boolean;
  guestTokensPerIp: number;
  globalDailyLimit: number;
}

const list = (v?: string) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const int = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : d;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const secret = env.SESSION_SECRET ?? '';
  if (secret.length < 32) throw new Error('SESSION_SECRET en az 32 karakter olmalı');
  const admin = env.ADMIN_TOKEN ?? '';
  return {
    sessionSecret: new TextEncoder().encode(secret),
    googleClientIds: list(env.GOOGLE_CLIENT_IDS),
    allowedOrigins: list(env.ALLOWED_ORIGINS),
    adminToken: admin.length >= 32 ? admin : null,
    allowGuest: env.ALLOW_GUEST !== 'false',
    dailyLimitUser: int(env.DAILY_LIMIT_USER, 100),
    dailyLimitGuest: int(env.DAILY_LIMIT_GUEST, 20),
    port: int(env.PORT, 8787),
    trustProxy: env.TRUST_PROXY === 'true',
    guestTokensPerIp: int(env.GUEST_TOKENS_PER_IP, 5),
    globalDailyLimit: int(env.GLOBAL_DAILY_LIMIT, 5000),
  };
}
