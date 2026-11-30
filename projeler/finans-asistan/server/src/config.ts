import { z } from 'zod';

const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');

const Env = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  HOST: z.string().default('127.0.0.1'),
  DATA_MODE: z.enum(['mock', 'live']).default('mock'),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  ASSISTANT_MODEL: z.string().default('claude-opus-5-5'),
  CORS_ORIGINS: z.string().default('http://localhost:8081,http://localhost:8099,http://localhost:19006'),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  ASSISTANT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  REQUIRE_AUTH: bool.default(false),
  AUTH_SECRET: z.string().min(32).optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Config = z.infer<typeof Env> & { corsOrigins: string[] };

export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  // Boş değerler tanımsız sayılır (.env içindeki 'ANAHTAR=' satırları)
  const clean = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== undefined && v !== ''));
  const parsed = Env.safeParse(clean);
  if (!parsed.success) {
    // Değerleri değil yalnızca alan adlarını yaz (gizli anahtar sızmasın)
    throw new Error(`Invalid configuration: ${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}`);
  }
  const c = parsed.data;
  if (c.REQUIRE_AUTH && !c.AUTH_SECRET) throw new Error('Invalid configuration: AUTH_SECRET is required when REQUIRE_AUTH=true');
  return { ...c, corsOrigins: c.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean) };
}
