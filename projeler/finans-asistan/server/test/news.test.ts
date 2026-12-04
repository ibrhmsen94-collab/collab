import { describe, expect, it } from 'vitest';
import { cleanHtml, GENERAL_FEEDS, NewsService, parseFeed, symbolFeed } from '../src/news/rss';
import { ALLOWED_HOSTS } from '../src/lib/http';
import { fakeFetch, NOW } from './helpers';

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>T</title>
<item><title><![CDATA[Stocks <b>rise</b> &amp; bonds fall]]></title><link>https://news.example.com/a</link>
<description><![CDATA[<p>Hello <script>alert(1)</script>world &#39;quoted&#39;</p><img src=x onerror=alert(1)>]]></description><pubDate>Fri, 27 Nov 2026 10:00:00 GMT</pubDate></item>
<item><title>Bad link</title><link>javascript:alert(1)</link></item>
<item><title>Second</title><link>https://news.example.com/b</link><pubDate>Fri, 27 Nov 2026 12:00:00 GMT</pubDate></item>
</channel></rss>`;

const ATOM = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom item</title><link href="https://x.example.com/1"/><updated>2026-11-27T09:00:00Z</updated><summary>Sum</summary></entry></feed>`;

describe('RSS ayrıştırma', () => {
  it('RSS 2.0: HTML temizlenir, güvensiz bağlantı atılır', () => {
    const items = parseFeed(RSS, 'Src', ['AAPL']);
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe('Stocks rise & bonds fall');
    expect(items[0].summary).toBe("Hello world 'quoted'");
    expect(items[0].summary).not.toMatch(/script|onerror|</);
    expect(items[0].publishedAt).toBe('2026-11-27T10:00:00.000Z');
    expect(items[0].symbols).toEqual(['AAPL']);
  });
  it('Atom', () => {
    expect(parseFeed(ATOM, 'A')[0]).toMatchObject({ title: 'Atom item', url: 'https://x.example.com/1', summary: 'Sum' });
  });
  it('DTD / varlık bildirimi reddedilir (XXE, billion laughs)', () => {
    const xxe = `<?xml version="1.0"?><!DOCTYPE r [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss><channel><item><title>&x;</title></item></channel></rss>`;
    expect(() => parseFeed(xxe, 'x')).toThrow('DTD');
  });
  it('cleanHtml kısaltır ve sayısal varlıkları güvenle çözer', () => {
    expect(cleanHtml('a'.repeat(10), 5)).toBe('aaaa…');
    expect(cleanHtml('&#x41;&#0;&lt;b&gt;')).toBe('A b');
    expect(cleanHtml(undefined)).toBe('');
  });
  it('tüm kaynaklar allowlist içinde; sembol yalnız sorgu parametresi', () => {
    for (const f of GENERAL_FEEDS) expect(ALLOWED_HOSTS.has(new URL(f.url).hostname)).toBe(true);
    const u = new URL(symbolFeed('A&B=C').url);
    expect(u.hostname).toBe('feeds.finance.yahoo.com');
    expect(u.searchParams.get('s')).toBe('A&B=C');
  });
});

describe('NewsService', () => {
  it('mock mod ağsız', async () => {
    const n = new NewsService('mock', undefined, () => NOW);
    expect((await n.general(3)).length).toBe(3);
    expect((await n.forSymbol('AAPL'))[0].symbols).toEqual(['AAPL']);
  });
  it('canlı: kaynakları birleştirir, tekrarı atar, bir kaynak hatası diğerlerini durdurmaz, tarihe göre sıralar', async () => {
    const f = fakeFetch({ 'finance.yahoo.com/news': RSS, 'cnbc.com': RSS, 'dowjones.io': ATOM });
    const items = await new NewsService('live', f).general();
    expect(items.map((i) => i.title)).toEqual(['Second', 'Stocks rise & bonds fall', 'Atom item']);
    expect(f.calls).toHaveLength(4);
  });
});

describe('yalnız https bağlantılar', () => {
  it('http bağlantılı öğe atılır', () => {
    const x = `<rss><channel><item><title>A</title><link>http://insecure.example.com/a</link></item><item><title>B</title><link>https://ok.example.com/b</link></item></channel></rss>`;
    expect(parseFeed(x, 's').map((i) => i.title)).toEqual(['B']);
  });
});
