import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { mockNews } from '../../../shared/mock-market';
import type { NewsItem } from '../../../shared/types';
import { TtlLruCache } from '../lib/cache';
import { safeFetchText, type Fetcher } from '../lib/http';

/** Sabit kaynak listesi: kullanıcı URL veremez (SSRF koruması). */
export const GENERAL_FEEDS = [
  { name: 'Yahoo Finance', url: 'https://finance.yahoo.com/news/rssindex' },
  { name: 'CNBC', url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114' },
  { name: 'MarketWatch', url: 'https://feeds.content.dowjones.io/public/rss/mw_topstories' },
  { name: 'Investing.com', url: 'https://www.investing.com/rss/news.rss' },
] as const;

export const symbolFeed = (symbol: string) => ({
  name: 'Yahoo Finance',
  url: `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(symbol)}&region=US&lang=en-US`,
});

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

/** HTML etiketlerini, betik/stil bloklarını temizler; temel varlıkları çözer. */
export function cleanHtml(s: unknown, max = 400): string {
  if (typeof s !== 'string') return '';
  let t = s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<(script|style|iframe|object)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+|#39);/gi, (m, e: string) => {
      const k = e.toLowerCase();
      if (ENTITIES[k]) return ENTITIES[k];
      if (k.startsWith('#x')) return safeChar(parseInt(k.slice(2), 16));
      if (k.startsWith('#')) return safeChar(parseInt(k.slice(1), 10));
      return m;
    })
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length > max) t = t.slice(0, max - 1).trimEnd() + '…';
  return t;
}

const safeChar = (n: number) => (Number.isFinite(n) && n > 31 && n < 0x10ffff ? String.fromCodePoint(n) : ' ');

function safeUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try {
    const x = new URL(u.trim());
    // Yalnız https: düz http bağlantılar (karışık içerik / ağda değiştirilme riski) atılır
    return x.protocol === 'https:' ? x.toString() : null;
  } catch {
    return null;
  }
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', processEntities: false, htmlEntities: false, parseTagValue: false, trimValues: true });

/** RSS 2.0 / Atom ayrıştırma. DTD/varlık bildirimleri reddedilir (XXE, "billion laughs"). */
export function parseFeed(xml: string, source: string, symbols: string[] = []): NewsItem[] {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('DTD not allowed');
  const doc = parser.parse(xml);
  const raw: any[] = [doc?.rss?.channel?.item, doc?.feed?.entry, doc?.['rdf:RDF']?.item].flatMap((x) => (x == null ? [] : Array.isArray(x) ? x : [x]));
  const items: NewsItem[] = [];
  for (const it of raw) {
    const link = safeUrl(typeof it.link === 'object' ? it.link?.['@href'] ?? it.link?.['#text'] : it.link);
    const title = cleanHtml(it.title?.['#text'] ?? it.title, 200);
    if (!link || !title) continue;
    const date = Date.parse(it.pubDate ?? it.published ?? it.updated ?? it['dc:date'] ?? '');
    items.push({
      id: createHash('sha1').update(link).digest('hex').slice(0, 16),
      title,
      summary: cleanHtml(it.description ?? it.summary?.['#text'] ?? it.summary ?? it.content?.['#text'] ?? '', 400),
      url: link,
      source,
      publishedAt: new Date(Number.isFinite(date) ? date : 0).toISOString(),
      symbols,
    });
  }
  return items;
}

export class NewsService {
  private cache = new TtlLruCache<NewsItem[]>(200);
  constructor(private mode: 'mock' | 'live', private fetcher?: Fetcher, private now: () => number = Date.now) {}

  async general(limit = 30): Promise<NewsItem[]> {
    if (this.mode === 'mock') return mockNews(undefined, this.now()).slice(0, limit);
    return this.cache.getOrLoad('general', 300_000, async () => {
      const res = await Promise.allSettled(GENERAL_FEEDS.map(async (f) => parseFeed(await safeFetchText(f.url, { fetcher: this.fetcher, accept: 'application/rss+xml, application/xml, text/xml' }), f.name)));
      return dedupe(res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))).slice(0, 60);
    }).then((x) => x.slice(0, limit));
  }

  async forSymbol(symbol: string, limit = 20): Promise<NewsItem[]> {
    if (this.mode === 'mock') return mockNews(symbol, this.now()).slice(0, limit);
    return this.cache.getOrLoad(`s:${symbol}`, 300_000, async () => {
      const f = symbolFeed(symbol);
      return dedupe(parseFeed(await safeFetchText(f.url, { fetcher: this.fetcher, accept: 'application/rss+xml, application/xml' }), f.name, [symbol]));
    }).then((x) => x.slice(0, limit));
  }
}

function dedupe(items: NewsItem[]): NewsItem[] {
  const seen = new Set<string>();
  return items
    .filter((x) => {
      const k = x.title.toLowerCase();
      if (seen.has(k) || seen.has(x.id)) return false;
      seen.add(k);
      seen.add(x.id);
      return true;
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
