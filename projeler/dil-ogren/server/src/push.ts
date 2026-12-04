import { mkdirSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

interface Entry { token: string; exp: number }

/** Kullanıcı → Expo push jetonu (süreli). Basit JSON dosyası; ölçeklenince veritabanına taşınmalı. */
export class PushStore {
  private map = new Map<string, Entry>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(private file: string | null = null, private now: () => number = Date.now) {
    if (file) {
      try {
        const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Entry>;
        for (const [k, v] of Object.entries(raw)) if (typeof v?.token === 'string' && typeof v.exp === 'number') this.map.set(k, v);
      } catch { /* ilk çalıştırma */ }
    }
  }
  set(sub: string, token: string, exp: number) { this.map.set(sub, { token, exp }); this.save(); }
  delete(sub: string) { if (this.map.delete(sub)) this.save(); }
  removeToken(token: string) {
    let changed = false;
    for (const [k, v] of this.map) if (v.token === token) { this.map.delete(k); changed = true; }
    if (changed) this.save();
  }
  tokens() {
    const t = this.now();
    for (const [k, v] of this.map) if (v.exp < t) this.map.delete(k);
    return [...new Set([...this.map.values()].map((v) => v.token))];
  }
  /** Diske yazma toplanır (her istekte senkron G/Ç yok) */
  private save() {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      mkdirSync(dirname(this.file!), { recursive: true });
      writeFile(this.file!, JSON.stringify(Object.fromEntries(this.map)), { mode: 0o600 }).catch(() => {});
    }, 1000);
    this.timer.unref?.();
  }
}

export interface Ticket { status: 'ok' | 'error'; details?: { error?: string } }
export type Sender = (messages: { to: string }[]) => Promise<Ticket[]>;

export const expoSender: Sender = async (messages) => {
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  if (!res.ok) throw new Error(`expo push ${res.status}`);
  return ((await res.json()) as { data?: Ticket[] }).data ?? [];
};

export async function broadcast(store: PushStore, send: Sender, title: string, body: string) {
  const tokens = store.tokens();
  for (let i = 0; i < tokens.length; i += 100) {
    const batch = tokens.slice(i, i + 100);
    const tickets = await send(batch.map((to) => ({ to, title, body, sound: 'default' })));
    // Kaldırılmış uygulamaların jetonlarını temizle
    tickets.forEach((t, k) => { if (t.details?.error === 'DeviceNotRegistered') store.removeToken(batch[k]); });
  }
  return tokens.length;
}
