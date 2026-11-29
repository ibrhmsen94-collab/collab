import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/** Kullanıcı → Expo push jetonu. Basit JSON dosyası; ölçeklenince veritabanına taşınmalı. */
export class PushStore {
  private map = new Map<string, string>();
  constructor(private file: string | null = null) {
    if (file) {
      try {
        this.map = new Map(Object.entries(JSON.parse(readFileSync(file, 'utf8'))));
      } catch { /* ilk çalıştırma */ }
    }
  }
  set(sub: string, token: string) { this.map.set(sub, token); this.save(); }
  delete(sub: string) { this.map.delete(sub); this.save(); }
  tokens() { return [...new Set(this.map.values())]; }
  private save() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(Object.fromEntries(this.map)), { mode: 0o600 });
  }
}

export type Sender = (messages: object[]) => Promise<void>;

export const expoSender: Sender = async (messages) => {
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  if (!res.ok) throw new Error(`expo push ${res.status}`);
};

export async function broadcast(store: PushStore, send: Sender, title: string, body: string) {
  const tokens = store.tokens();
  for (let i = 0; i < tokens.length; i += 100) {
    await send(tokens.slice(i, i + 100).map((to) => ({ to, title, body, sound: 'default' })));
  }
  return tokens.length;
}
