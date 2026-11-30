// Kağıt işlem (simülasyon) hesabı: gerçek emir YOK. Saf fonksiyonlar.
import { resolveAsset } from '../../../shared/catalog';
import { toEurFactor } from '../../../shared/fx';
import type { Category, Quote } from '../../../shared/types';

export interface PaperPosition {
  symbol: string;
  qty: number;
  /** Varlık para biriminde ortalama maliyet */
  avgPrice: number;
  currency: string;
  category: Category;
  stopLoss?: number;
  takeProfit?: number;
}

export interface Trade {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price: number;
  currency: string;
  fxToEur: number;
  time: number;
  /** Gerçekleşen K/Z (EUR), yalnız satışta */
  realizedEur?: number;
}

export interface PaperAccount {
  startCash: number;
  /** EUR */
  cash: number;
  positions: PaperPosition[];
  trades: Trade[];
}

export const newAccount = (startCash = 10_000): PaperAccount => ({ startCash, cash: startCash, positions: [], trades: [] });

export interface Order {
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price: number;
  currency: string;
  fxToEur: number;
  stopLoss?: number;
  takeProfit?: number;
  time: number;
  id: string;
}

export type TradeError = 'invalid' | 'insufficient_cash' | 'insufficient_qty';

const EPS = 1e-9;

export function applyTrade(acc: PaperAccount, o: Order): { ok: true; account: PaperAccount } | { ok: false; error: TradeError } {
  if (!(o.qty > 0) || !(o.price > 0) || !(o.fxToEur > 0) || !Number.isFinite(o.qty * o.price)) return { ok: false, error: 'invalid' };
  const costEur = o.qty * o.price * o.fxToEur;
  const existing = acc.positions.find((p) => p.symbol === o.symbol);
  if (o.side === 'buy') {
    if (costEur > acc.cash + EPS) return { ok: false, error: 'insufficient_cash' };
    const positions = existing
      ? acc.positions.map((p) =>
          p === existing
            ? { ...p, qty: p.qty + o.qty, avgPrice: (p.qty * p.avgPrice + o.qty * o.price) / (p.qty + o.qty), stopLoss: o.stopLoss ?? p.stopLoss, takeProfit: o.takeProfit ?? p.takeProfit }
            : p,
        )
      : [...acc.positions, { symbol: o.symbol, qty: o.qty, avgPrice: o.price, currency: o.currency, category: resolveAsset(o.symbol)?.category ?? 'stock', stopLoss: o.stopLoss, takeProfit: o.takeProfit }];
    return { ok: true, account: { ...acc, cash: acc.cash - costEur, positions, trades: [...acc.trades, { id: o.id, symbol: o.symbol, side: 'buy', qty: o.qty, price: o.price, currency: o.currency, fxToEur: o.fxToEur, time: o.time }] } };
  }
  if (!existing || existing.qty + EPS < o.qty) return { ok: false, error: 'insufficient_qty' };
  const realizedEur = o.qty * (o.price - existing.avgPrice) * o.fxToEur;
  const left = existing.qty - o.qty;
  const positions = left <= EPS ? acc.positions.filter((p) => p !== existing) : acc.positions.map((p) => (p === existing ? { ...p, qty: left } : p));
  return { ok: true, account: { ...acc, cash: acc.cash + costEur, positions, trades: [...acc.trades, { id: o.id, symbol: o.symbol, side: 'sell', qty: o.qty, price: o.price, currency: o.currency, fxToEur: o.fxToEur, time: o.time, realizedEur }] } };
}

export function setStops(acc: PaperAccount, symbol: string, stopLoss?: number, takeProfit?: number): PaperAccount {
  return { ...acc, positions: acc.positions.map((p) => (p.symbol === symbol ? { ...p, stopLoss, takeProfit } : p)) };
}

export interface ValuedPosition extends PaperPosition {
  price: number;
  changePct: number;
  valueEur: number;
  costEur: number;
  pnlEur: number;
  pnlPct: number;
  weight: number;
}

/**
 * EUR değerleme. Kuru bilinmeyen pozisyonlar 1 kurla DEĞERLENMEZ: toplamlardan çıkarılır ve `unpriced` listesinde döner.
 */
export function valuate(acc: PaperAccount, quotes: Map<string, Quote>) {
  const unpriced: string[] = [];
  const rows: ValuedPosition[] = [];
  for (const p of acc.positions) {
    const q = quotes.get(p.symbol);
    const fx = toEurFactor(q?.currency || p.currency, quotes);
    if (fx == null) {
      unpriced.push(p.symbol);
      continue;
    }
    const price = q?.price ?? p.avgPrice;
    const valueEur = p.qty * price * fx;
    const costEur = p.qty * p.avgPrice * fx;
    rows.push({ ...p, price, changePct: q?.changePct ?? 0, valueEur, costEur, pnlEur: valueEur - costEur, pnlPct: p.avgPrice ? (price / p.avgPrice - 1) * 100 : 0, weight: 0 });
  }
  const invested = rows.reduce((s, r) => s + r.valueEur, 0);
  const total = invested + acc.cash;
  rows.forEach((r) => (r.weight = total > 0 ? r.valueEur / total : 0));
  const allocation: Partial<Record<Category | 'cash', number>> = { cash: total > 0 ? acc.cash / total : 1 };
  for (const r of rows) allocation[r.category] = (allocation[r.category] ?? 0) + r.weight;
  const realized = acc.trades.reduce((s, t) => s + (t.realizedEur ?? 0), 0);
  const dayChangeEur = rows.reduce((s, r) => s + r.valueEur - r.valueEur / (1 + r.changePct / 100), 0);
  return {
    rows: rows.sort((a, b) => b.valueEur - a.valueEur),
    unpriced,
    invested,
    total,
    cash: acc.cash,
    unrealized: rows.reduce((s, r) => s + r.pnlEur, 0),
    realized,
    totalReturnPct: acc.startCash > 0 ? (total / acc.startCash - 1) * 100 : 0,
    dayChangeEur,
    allocation,
  };
}

/** Portföy değer geçmişi (ör. alarm/düşüş için) — en fazla 500 kayıt tutulur. */
export function pushValueHistory(hist: { t: number; v: number }[], t: number, v: number): { t: number; v: number }[] {
  const last = hist[hist.length - 1];
  // Aynı saat içindeki kayıtları birleştir
  const next = last && Math.floor(last.t / 3_600_000) === Math.floor(t / 3_600_000) ? [...hist.slice(0, -1), { t, v }] : [...hist, { t, v }];
  return next.slice(-500);
}
