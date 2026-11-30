import type { Lang } from '../i18n';

const LOCALE: Record<Lang, string> = { en: 'en-GB', tr: 'tr-TR', de: 'de-DE' };
const cache = new Map<string, Intl.NumberFormat>();
const nf = (lang: Lang, o: Intl.NumberFormatOptions) => {
  const k = lang + JSON.stringify(o);
  let f = cache.get(k);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE[lang], o);
    cache.set(k, f);
  }
  return f;
};

/** Fiyat basamağı büyüklüğe göre: küçük fiyatlarda daha çok ondalık. */
export function decimalsFor(v: number): number {
  const a = Math.abs(v);
  return a >= 1000 ? 2 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6;
}

export function fmtPrice(lang: Lang, v: number | null | undefined, currency?: string): string {
  if (v == null || !Number.isFinite(v)) return '–';
  const d = decimalsFor(v);
  return nf(lang, currency ? { style: 'currency', currency, minimumFractionDigits: d, maximumFractionDigits: d } : { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
}

export function fmtMoney(lang: Lang, v: number | null | undefined, currency = 'EUR'): string {
  if (v == null || !Number.isFinite(v)) return '–';
  return nf(lang, { style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(v);
}

export function fmtPct(lang: Lang, v: number | null | undefined, signed = true): string {
  if (v == null || !Number.isFinite(v)) return '–';
  const n = nf(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(v));
  const sign = v < 0 ? '−' : signed && v > 0 ? '+' : '';
  if (lang === 'tr') return `${sign}%${n}`;
  if (lang === 'de') return `${sign}${n} %`;
  return `${sign}${n}%`;
}

export function fmtNum(lang: Lang, v: number | null | undefined, digits = 2): string {
  if (v == null || !Number.isFinite(v)) return '–';
  return nf(lang, { maximumFractionDigits: digits }).format(v);
}

export function fmtTime(lang: Lang, iso: string | number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '–';
  return d.toLocaleString(LOCALE[lang], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function fmtAxisTime(lang: Lang, t: number, intraday: boolean): string {
  const d = new Date(t);
  return intraday
    ? d.toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(LOCALE[lang], { day: '2-digit', month: 'short', year: '2-digit' });
}

/** Kullanıcı girişi: virgül veya nokta ondalık ayırıcı. Geçersizse null. */
export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/** İşaretli ondalık (ör. −5 = %5 düşüş alarmı). Unicode eksi de kabul edilir. */
export function parseSignedDecimal(s: string): number | null {
  const t = s.trim().replace(/\s/g, '').replace('−', '-');
  const neg = t.startsWith('-');
  const v = parseDecimal(neg ? t.slice(1) : t);
  return v == null ? null : neg ? -v : v;
}
