// Uçtan uca test için: gerçek güvenlik katmanı + sahte YZ (ücretsiz, ağsız)
import { serve } from '@hono/node-server';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { PushStore } from '../src/push.js';

const config = loadConfig({ ...process.env, SESSION_SECRET: 'e2e-'.repeat(10), ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS ?? 'http://localhost:8090' });
const app = createApp({
  config,
  push: new PushStore(),
  send: async () => [],
  verifyGoogle: async () => { throw new Error('no'); },
  ai: {
    tutor: async (r) => ({ reply: `¡Hola! ¿Qué quieres tomar? (${r.scenario})`, translation: 'Merhaba! Ne almak istersin?', correction: r.messages.at(-1)!.content.includes('quiero un cafe') ? 'Quiero un café.' : null, tip: 'café = kahve' }),
    explain: async () => ({ explanation: 'Bu kelime "teşekkürler" demek.' }),
    unit: async (r) => ({ items: r.words.map((w) => ({ id: w.id, text: `nl-${w.en}`, romanization: null })) }),
  },
});
serve({ fetch: app.fetch, port: Number(process.env.PORT ?? 8788) });
console.log('fake server ready');
