// Kalıcı veri: şema doğrulama + varsayılanlar (bozuk/eski veride çökmez).
import type { Alert } from '../../../shared/alerts';
import { ALERT_KINDS } from '../../../shared/alerts';
import { normalizeSymbol } from '../../../shared/catalog';
import type { Level, RiskProfile } from '../../../shared/types';
import type { Lang } from '../i18n';
import { newAccount, type PaperAccount } from './portfolio';

export interface Settings {
  lang: Lang;
  currency: 'EUR';
  riskProfile: RiskProfile;
  notifications: boolean;
  pollSec: 15 | 30 | 60;
}

export interface InboxItem {
  id: string;
  time: number;
  level: Level;
  title: string;
  body: string;
  symbol?: string;
  read: boolean;
}

export interface Data {
  version: 1;
  settings: Settings;
  watchlist: string[];
  account: PaperAccount;
  alerts: Alert[];
  inbox: InboxItem[];
  valueHistory: { t: number; v: number }[];
}

/** Hassas ayarlar: native'de SecureStore, web'de (güvensiz) yerel depolama yedeği. */
export interface SecureSettings {
  serverUrl: string;
  biometricLock: boolean;
  deviceToken?: string;
}

export const DEFAULT_WATCHLIST = ['^GSPC', '^GDAXI', 'XU100.IS', 'AAPL', 'NVDA', 'SAP.DE', 'THYAO.IS', 'BTC-USD', 'EURUSD', 'GC=F'];

export const defaultData = (lang: Lang): Data => ({
  version: 1,
  settings: { lang, currency: 'EUR', riskProfile: 'balanced', notifications: false, pollSec: 30 },
  watchlist: [...DEFAULT_WATCHLIST],
  account: newAccount(10_000),
  alerts: [],
  inbox: [],
  valueHistory: [],
});

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const oneOf = <T extends string | number>(x: unknown, opts: readonly T[], d: T): T => (opts.includes(x as T) ? (x as T) : d);

export function parseData(raw: string | null, lang: Lang): Data {
  const d = defaultData(lang);
  if (!raw) return d;
  let j: any;
  try {
    j = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!j || typeof j !== 'object') return d;
  const s = j.settings ?? {};
  const settings: Settings = {
    lang: oneOf(s.lang, ['en', 'tr', 'de'] as const, lang),
    currency: 'EUR',
    riskProfile: oneOf(s.riskProfile, ['conservative', 'balanced', 'aggressive'] as const, 'balanced'),
    notifications: s.notifications === true,
    pollSec: oneOf(s.pollSec, [15, 30, 60] as const, 30),
  };
  const watchlist = Array.isArray(j.watchlist) ? [...new Set(j.watchlist.map((x: unknown) => (typeof x === 'string' ? normalizeSymbol(x) : null)).filter(Boolean) as string[])].slice(0, 100) : d.watchlist;
  const a = j.account ?? {};
  const account: PaperAccount = {
    startCash: isNum(a.startCash) && a.startCash > 0 ? a.startCash : 10_000,
    cash: isNum(a.cash) && a.cash >= 0 ? a.cash : 10_000,
    positions: Array.isArray(a.positions) ? a.positions.filter((p: any) => p && normalizeSymbol(String(p.symbol)) && isNum(p.qty) && p.qty > 0 && isNum(p.avgPrice)) : [],
    trades: Array.isArray(a.trades) ? a.trades.filter((t: any) => t && typeof t.symbol === 'string' && isNum(t.qty)).slice(-200) : [],
  };
  const alerts: Alert[] = Array.isArray(j.alerts) ? j.alerts.filter((x: any) => x && typeof x.id === 'string' && ALERT_KINDS.includes(x.kind) && isNum(x.threshold)).slice(0, 100) : [];
  const inbox: InboxItem[] = Array.isArray(j.inbox) ? j.inbox.filter((x: any) => x && typeof x.id === 'string' && typeof x.title === 'string').slice(0, 100) : [];
  const valueHistory = Array.isArray(j.valueHistory) ? j.valueHistory.filter((x: any) => x && isNum(x.t) && isNum(x.v)).slice(-500) : [];
  return { version: 1, settings, watchlist, account, alerts, inbox, valueHistory };
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/** Sunucu adresi: https zorunlu; düz http yalnızca yerel geliştirme (localhost) için. Kimlik bilgisi/yol parçası kabul edilmez. */
export function serverUrlError(raw: string): 'invalid' | 'https_required' | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return 'invalid';
  }
  if (u.username || u.password || u.search || u.hash) return 'invalid';
  if (u.protocol === 'https:') return null;
  if (u.protocol === 'http:') return LOCAL_HOSTS.has(u.hostname) ? null : 'https_required';
  return 'invalid';
}

export function parseSecure(raw: string | null, defaultUrl: string): SecureSettings {
  try {
    const j = raw ? JSON.parse(raw) : {};
    const url = typeof j.serverUrl === 'string' && !serverUrlError(j.serverUrl) ? j.serverUrl : defaultUrl;
    return { serverUrl: url, biometricLock: j.biometricLock === true, deviceToken: typeof j.deviceToken === 'string' ? j.deviceToken : undefined };
  } catch {
    return { serverUrl: defaultUrl, biometricLock: false };
  }
}
