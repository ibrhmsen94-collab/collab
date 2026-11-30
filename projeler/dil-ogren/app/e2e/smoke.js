// Web derlemesinde uçtan uca akış: node e2e/smoke.js [url] [ekran-klasörü]
const { chromium } = require('playwright');
const URL = process.argv[2] ?? 'http://localhost:8090';
const SHOTS = process.argv[3] ?? null;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'tr-TR' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (process.env.DEBUG_E2E) page.on('response', async (r) => r.url().includes('8788') && console.log('NET', r.request().method(), r.url(), r.status(), await r.text().catch(() => '')));
  page.on('dialog', (d) => d.accept());
  const id = (s) => page.getByTestId(s);
  const shot = async (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` });
  const has = async (s) => (await id(s).count()) > 0 && (await id(s).first().isVisible());

  // Sabit saat: canlar bitince saati ileri sararak yenilenmelerini sağlarız
  await page.clock.install({ time: new Date('2026-11-02T07:00:00') });
  await page.goto(URL);
  await id('ui-tr').click();
  await shot('01-karsilama');
  await id('onb-next').click();
  await id('lang-es').click();
  await shot('02-dil-secimi');
  await id('onb-next').click();
  await id('level-beginner').click();
  await id('goal-30').click();
  await id('onb-next').click();
  await id('onb-next').click();
  await id('start-greet').waitFor();
  await shot('03-ana-sayfa');

  let asked = false;
  async function playLesson(prefix) {
    for (let step = 0; step < 40; step++) {
      if (process.env.DEBUG_E2E) console.log(prefix, step, await page.locator('[data-testid]').evaluateAll((els) => els.map((e) => e.dataset.testid).join(',')));
      if (await has('done-continue')) return true;
      if (await has('ml-0')) {
        const n = await page.locator('[data-testid^="ml-"]').count();
        for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) {
          if (await has('continue')) break;
          await id(`ml-${k}`).click(); await id(`mr-${j}`).click();
        }
        if (prefix && step < 8) await shot(`${prefix}-eslestirme`);
        await id('continue').click();
        continue;
      }
      if (await has('continue')) { await id('continue').click(); continue; }
      const hl = page.getByText(/❤️ \d/);
      const hearts = (await hl.count()) ? await hl.first().textContent() : null;
      if (hearts && /❤️ [01]$/.test(hearts.trim())) await page.clock.fastForward('03:00:00');
      if (!(await has('check')) && !(await has('type-input')) && !(await has('opt-0'))) { await page.screenshot({ path: '/tmp/claude-0/stuck.png' }); throw new Error('takıldı ' + step); }
      if (await has('type-input')) await id('type-input').fill('hola');
      else await id('opt-0').click();
      if (prefix && step === 0) await shot(`${prefix}-soru`);
      await id('check').click();
      if (prefix && !asked && (await has('ask-why'))) {
        asked = true;
        await id('ask-why').click();
        await page.getByText(/^🦊 /).waitFor().catch(async (e) => { await page.screenshot({ path: '/tmp/claude-0/why.png' }); throw e; });
        await shot(`${prefix}-neden`);
      }
      await id('continue').click();
    }
    return false;
  }

  await id('start-greet').click();
  if (!(await playLesson('04'))) throw new Error('ders bitmedi');
  await shot('05-sonuc');
  await page.getByText('Ders tamamlandı!').waitFor();
  await id('done-continue').click();
  await page.getByText(/🔥 1/).waitFor();
  await id('start-numbers').waitFor(); // ikinci ünite açıldı

  await id('tab-practice').click();
  await id('practice-start').click();
  if (!(await playLesson(null))) throw new Error('tekrar bitmedi');
  await id('done-continue').click();

  await id('tab-tutor').click();
  await id('sc-cafe').click();
  await id('tutor-input').fill('Hola, quiero un cafe');
  await id('tutor-send').click();
  await page.getByText(/Qué quieres tomar/).waitFor().catch(async (e) => { await page.screenshot({ path: '/tmp/claude-0/tutor.png' }); throw e; });
  await page.getByText(/Quiero un café\./).waitFor();
  // İkinci mesaj: sunucu imzalı asistan turu geri gönderilir ve kabul edilmeli
  await id('tutor-input').fill('Un té, por favor');
  await id('tutor-send').click();
  await page.waitForFunction(() => document.body.innerText.split('Qué quieres tomar').length > 2);
  await shot('06-fino-sohbet');

  await id('tab-profile').click();
  await page.getByText('Rozetler').waitFor();
  await shot('07-profil');
  await id('change-lang').click();
  await id('pl-nl').click();
  await id('tab-learn').click();
  await id('prepare-greet').click();
  await id('start-greet').waitFor({ timeout: 10000 });
  await shot('08-yz-kursu');

  if (errors.length) throw new Error('sayfa hataları: ' + errors.join(' | '));
  await browser.close();
  console.log('E2E OK');
})().catch((e) => { console.error(e); process.exit(1); });
