// Asistan için anahtar (cihaz/IP) başına günlük istek + token bütçesi (bellek içi, UTC günü).

export interface BudgetState {
  day: string;
  requests: number;
  tokens: number;
}

export class DailyBudget {
  private map = new Map<string, BudgetState>();
  constructor(private maxRequests: number, private maxTokens: number, private now: () => number = Date.now, private maxKeys = 50_000) {}

  private state(key: string): BudgetState {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    let s = this.map.get(key);
    if (!s || s.day !== day) {
      s = { day, requests: 0, tokens: 0 };
      if (this.map.size >= this.maxKeys) this.map.delete(this.map.keys().next().value as string);
      this.map.set(key, s);
    }
    return s;
  }

  /** İstek hakkı varsa sayacı artırır ve true döner. */
  tryStart(key: string): { ok: true } | { ok: false; reason: 'requests' | 'tokens' } {
    const s = this.state(key);
    if (s.requests >= this.maxRequests) return { ok: false, reason: 'requests' };
    if (s.tokens >= this.maxTokens) return { ok: false, reason: 'tokens' };
    s.requests++;
    return { ok: true };
  }

  addTokens(key: string, tokens: number) {
    if (Number.isFinite(tokens) && tokens > 0) this.state(key).tokens += tokens;
  }

  get(key: string): BudgetState {
    return { ...this.state(key) };
  }
}
