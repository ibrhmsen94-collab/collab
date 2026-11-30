// Web derlemesi üzerinde uçtan uca duman testi. Kullanım: node e2e/smoke.js <url> [ekran-görüntüsü-klasörü]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const url = process.argv[2] || 'http://localhost:8098';
const shots = process.argv[3];
const NIGHT = new Date(2026, 10, 28, 23, 0, 0); // 28 Kasım 23:00
const MIN = 60_000;

async function open(browser, scheme, seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'tr-TR', colorScheme: scheme, deviceScaleFactor: shots ? 2 : 1 });
  await ctx.grantPermissions(['notifications']);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.clock.install({ time: NIGHT });
  if (seed) await page.addInitScript((d) => localStorage.setItem('uyku-takibi:v1', d), JSON.stringify(seed));
  await page.goto(url);
  return { page, errors, ctx };
}

(async () => {
  const browser = await chromium.launch();
  const shot = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });

  // 1) Karşılama → plan → izinler → sensörle bir gece → akıllı alarm → özet
  {
    const { page, errors } = await open(browser, 'light');
    const id = (x) => page.getByTestId(x);
    await id('lang-tr').waitFor();
    await shot(page, '01-karsilama');
    await id('onb-next').click();
    await id('goal-dec').click();
    await id('goal-dec').click();
    assert.equal((await id('goal-value').textContent()).trim(), '7:30');
    await shot(page, '02-plan');
    await id('onb-next').click();
    await shot(page, '03-izinler');
    await id('onb-start').click();

    await id('empty').waitFor();
    assert.match(await id('bedtime-hint').textContent(), /23:15/);
    await shot(page, '04-ozet-bos');

    await id('start-sleep').click();
    await id('sleep-mode').waitFor();
    assert.match(await id('alarm-window').textContent(), /06:30 – 07:00/);
    await page.clock.runFor(5 * MIN);
    await shot(page, '05-uyku-modu');
    // Gece boyunca hareket yok → derin uyku; en geç saat 07:00'de alarm
    await page.clock.runFor(8 * 60 * MIN);
    await id('wake-screen').waitFor();
    assert.match(await id('wake-msg').textContent(), /Kalkış saatin geldi|Yeterli uykuyu/);
    await shot(page, '06-alarm');
    await id('rate-4').click();

    await id('night-card').waitFor();
    const asleep = await id('asleep').textContent();
    assert.match(asleep, /^[78] sa/);
    await shot(page, '07-son-gece');
    await page.getByTestId('tab-trends').click();
    await id('week-bars').waitFor();
    await shot(page, '08-egilimler');
    await page.getByTestId('tab-settings').click();
    await id('delete-all').waitFor();
    await shot(page, '09-ayarlar');
    assert.deepEqual(errors.filter((e) => !/DeviceMotion|motion/i.test(e)), []);
  }

  // 2) Sensörsüz pasif tahmin + elle ekleme, koyu tema
  {
    const t0 = NIGHT.getTime() - 24 * 60 * MIN; // önceki gece 23:00
    const seed = {
      version: 1,
      settings: { onboarded: true, lang: 'tr', passive: true },
      sessions: [],
      usage: [
        { t: t0 - 30 * MIN, active: true }, { t: t0 + 20 * MIN, active: false }, { t: t0 + 7.5 * 60 * MIN, active: true },
        { t: t0 + 7.5 * 60 * MIN + 5 * MIN, active: false },
      ],
    };
    const { page, errors } = await open(browser, 'dark', seed);
    const id = (x) => page.getByTestId(x);
    await id('passive-card').waitFor();
    assert.match(await id('passive-card').textContent(), /23:20 – 06:30/);
    await shot(page, '10-pasif-tahmin');
    await id('passive-yes').click();
    await id('night-card').waitFor();
    assert.equal(await id('passive-card').count(), 0);
    assert.match(await id('asleep').textContent(), /^7 sa 10/);
    await id('add-manual').click();
    await id('manual-save').click();
    await shot(page, '11-koyu-ozet');
    await page.getByTestId('tab-trends').click();
    await id('avg').waitFor();
    await shot(page, '12-koyu-egilimler');
    assert.deepEqual(errors, []);
  }

  // 3) Sensörlü gece: hipnogram ve evre dağılımı
  {
    const start = NIGHT.getTime() - 24 * 60 * MIN - 30 * MIN; // önceki gün 22:30
    const activity = Array.from({ length: 495 }, (_, i) => {
      if (i < 18 || i > 485) return 0.6;
      if (i > 250 && i < 262) return 0.7;
      const c = (i - 18) % 95;
      return c < 25 ? 0 : c % 6 === 0 ? 0.18 : 0.05;
    });
    const seed = { version: 1, settings: { onboarded: true, lang: 'tr', passive: false }, usage: [],
      sessions: [{ id: 'g1', start, end: start + 495 * MIN, source: 'sensor', activity, noise: activity.map((a) => (a > 0.5 ? 0.6 : 0.1)) }] };
    const { page, errors } = await open(browser, 'light', seed);
    const id = (x) => page.getByTestId(x);
    await id('hypnogram').waitFor();
    assert.match(await id('stage-deep').textContent(), /Derin [1-9]:\d\d/);
    assert.match(await id('asleep').textContent(), /^7 sa/);
    await shot(page, '13-sensorlu-gece');
    assert.deepEqual(errors, []);
  }

  await browser.close();
  console.log('E2E: tüm akışlar geçti');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
