import { serve } from '@hono/node-server';
import { claudeAi } from './ai.js';
import { createApp } from './app.js';
import { googleVerifier } from './auth.js';
import { loadConfig } from './config.js';
import { expoSender, PushStore } from './push.js';

const config = loadConfig();
if (!process.env.ANTHROPIC_API_KEY) console.warn('Uyarı: ANTHROPIC_API_KEY yok — yapay zekâ uçları hata verir.');

const app = createApp({
  config,
  ai: claudeAi(),
  verifyGoogle: googleVerifier(config.googleClientIds),
  push: new PushStore('data/push-tokens.json'),
  send: expoSender,
});

serve({ fetch: app.fetch, port: config.port }, (i) => console.log(`LingoFox sunucusu :${i.port}`));
