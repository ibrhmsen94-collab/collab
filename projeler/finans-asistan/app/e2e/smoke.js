// Web derlemesi üzerinde uçtan uca duman testi.
// Önkoşul: dist/ 8099'da servis ediliyor, sunucu 8787'de DATA_MODE=mock ile çalışıyor (API anahtarı yok).
// Kullanım: node e2e/smoke.js [url] [ekran-görüntüsü-klasörü]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const url = process.argv[2] || 'http://localhost:8099';
const shots = process.argv[3];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US', deviceScaleFactor: shots ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  let allowOffline = false;
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (allowOffline && /ERR_CONNECTION_REFUSED|Failed to fetch/.test(m.text())) return;
    errors.push(m.text());
  });
  const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
  const id = (x) => page.getByTestId(x);
  const text = async (x) => (await id(x).first().textContent()).trim();

  await page.goto(url);
  // 1) Piyasalar: sunucuya bağlı (demo banner yok), toplu fiyat
  await id('row-^GSPC').waitFor();
  await page.waitForTimeout(800);
  assert.equal(await id('demo-banner').count(), 0, 'sunucu modunda demo banner olmamalı');
  assert.match(await text('price-^GSPC'), /\d/);
  await id('cat-crypto').click();
  await id('row-BTC-USD').waitFor();
  await page.waitForTimeout(600);
  await shot('01-piyasalar');
  await id('market-search').fill('garanti');
  await id('row-GARAN.IS').waitFor();
  await id('market-search').fill('');

  // 2) Varlık detayı: grafik, aralık, teknik özet
  await id('cat-stock').click();
  await id('row-AAPL').click();
  await id('detail-price').waitFor();
  await id('range-1y').click();
  await id('tech-rsi').waitFor();
  assert.match(await text('tech-overall'), /Bullish|Bearish|Neutral/);
  await page.waitForTimeout(400);
  await shot('02-varlik-detay');

  // 3) Alarm kur (eşik 1 → hemen tetiklenir)
  await id('alert-kind-price_above').click();
  await id('alert-threshold').fill('abc');
  await id('alert-create').click();
  assert.match(await text('alert-msg'), /valid/);
  await id('alert-threshold').fill('1');
  await id('alert-create').click();
  assert.match(await text('alert-msg'), /Alert created/);

  // 4) Kağıt işlem + risk kontrolü
  await id('buy').click();
  await id('trade-sheet').waitFor();
  await id('trade-qty').fill('5');
  await id('trade-check').click();
  await id('finding-no_stop').waitFor();
  assert.equal(await id('trade-confirm').isDisabled(), true, 'uyarı onaylanmadan işlem olmamalı');
  await shot('03-risk-kontrol');
  await id('use-stop').click();
  await id('trade-check').click();
  await id('trade-findings').waitFor();
  assert.equal(await id('finding-no_stop').count(), 0);
  if (await id('trade-ack').count()) await id('trade-ack').click();
  await id('trade-confirm').click();
  assert.match(await text('trade-msg'), /executed/);
  await id('trade-sheet').waitFor({ state: 'detached' });

  // Kaldıraç: dengeli profilde engellenir
  await id('buy').click();
  await id('trade-qty').fill('1');
  await id('lev-5').click();
  await id('trade-check').click();
  await id('trade-blocked').waitFor();
  assert.ok(await id('finding-leverage_blocked').count());
  assert.equal(await id('trade-confirm').isDisabled(), true);
  await id('trade-cancel').click();

  // 5) Portföy: pozisyon, sağlık puanı, risk uyarıları
  await id('tab-portfolio').click();
  await id('pos-AAPL').waitFor();
  await id('health-score').waitFor();
  const score = Number(await text('health-score'));
  assert.ok(score >= 0 && score <= 100);
  await page.waitForTimeout(400);
  await shot('04-portfoy');

  // 6) Uyarı merkezi: alarm tetiklenir
  await id('tab-watchlist').click();
  await id('open-alerts').click();
  await id('alert-center').waitFor();
  await id('alerts-check').click();
  await id('inbox-item').first().waitFor();
  assert.match(await id('inbox-item').first().textContent(), /AAPL: Price above/);
  await shot('05-uyari-merkezi');
  await id('alerts-close').click();

  // 7) Haberler + AI özeti (anahtar yok → demo yanıt)
  await id('tab-news').click();
  await page.getByText('Top Stories').first().waitFor();
  await id('news-summary').click();
  await id('news-summary-card').waitFor();
  await page.waitForTimeout(800);
  await shot('06-haberler');

  // 8) Asistan: detaydan bağlamlı soru
  await id('tab-markets').click();
  await id('cat-stock').click();
  await id('row-AAPL').click();
  await id('ask-ai').click();
  await id('ai-context').waitFor();
  assert.match(await text('ai-context'), /AAPL/);
  await page.waitForFunction(() => {
    const els = document.querySelectorAll('[data-testid="ai-reply"]');
    return els.length && /Risk note/.test(els[els.length - 1].textContent || '');
  });
  assert.ok(await id('ai-demo').count(), 'anahtar yokken demo uyarısı görünmeli');
  await id('ai-input').fill('Explain RSI');
  await id('ai-send').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="ai-reply"]').length === 2);
  await page.waitForTimeout(600);
  await shot('07-asistan');

  // 9) Ayarlar: durum, dil değişimi
  await id('tab-settings').click();
  assert.match(await text('set-status'), /Connected to server/);
  await id('set-risk-conservative').click();
  await id('set-lang-de').click();
  await page.getByText('Einstellungen').first().waitFor();
  await id('set-lang-tr').click();
  await page.getByText('Ayarlar').first().waitFor();
  await shot('08-ayarlar');

  // 10) Kalıcılık
  await page.reload();
  await id('tab-portfolio').click();
  await id('pos-AAPL').waitFor();
  await page.getByText('Toplam değer').waitFor();

  // 11) Koyu tema
  await page.emulateMedia({ colorScheme: 'dark' });
  await id('tab-markets').click();
  await id('row-^GSPC').waitFor();
  await page.waitForTimeout(800);
  await shot('09-koyu-tema');
  await page.emulateMedia({ colorScheme: 'light' });

  // 12) Sunucuya ulaşılamıyor → demo modu
  allowOffline = true;
  await id('tab-settings').click();
  // localhost dışı düz http reddedilir
  await id('set-url').fill('http://example.com');
  await id('set-url-test').click();
  assert.match(await text('set-url-msg'), /https/);
  await id('set-url').fill('http://localhost:8790');
  await id('set-url-test').click();
  await page.getByText('Demo modu (çevrimdışı)').waitFor();
  await id('tab-markets').click();
  await id('demo-banner').waitFor();
  await id('row-^GSPC').waitFor();
  assert.match(await text('price-^GSPC'), /\d/);
  await shot('10-demo-modu');

  if (errors.length) console.error(errors);
  assert.deepEqual(errors, [], 'konsol hatası olmamalı');
  await browser.close();
  console.log('E2E OK');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
