// Chrome Web Store görselleri: 3× 1280×800 ekran görüntüsü + 440×280 küçük tanıtım kutusu
import { readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const R = (...p) => join(dirname(fileURLToPath(import.meta.url)), ...p);
const out = R('cikti', 'chrome-store'); mkdirSync(out, { recursive: true });
const b64 = (p) => 'data:image/png;base64,' + readFileSync(R('../emlak-brosur-eklentisi', p)).toString('base64');
const icon = b64('extension/icons/128.png'), klasik = b64('ekran-goruntuleri/brosur-klasik.png'), noir = b64('ekran-goruntuleri/brosur-noir.png'), popup = b64('ekran-goruntuleri/popup.png');
const base = `*{box-sizing:border-box}body{margin:0;font-family:Inter,Arial,sans-serif;background:linear-gradient(135deg,#f3eee5,#ddd3c3);color:#1d1c1a;overflow:hidden;position:relative}
h1{font:400 54px/1.1 Georgia,serif;margin:0}p{font-size:22px;color:#5f5a52;margin:16px 0 0;max-width:460px;line-height:1.45}
.sh{box-shadow:0 24px 50px rgba(0,0,0,.25);border-radius:6px;position:absolute}`;
const shots = [
  ['1-tek-tik.png', `<div style="position:absolute;left:80px;top:200px;width:480px"><h1>Any listing → luxury brochure</h1><p>One click turns a property page into a print-ready A4 brochure with your logo and contact details.</p></div>
   <img class="sh" src="${popup}" style="left:620px;top:90px;height:620px"><img class="sh" src="${klasik}" style="left:930px;top:60px;width:290px;height:760px;object-fit:cover;object-position:top">`],
  ['2-iki-stil.png', `<div style="position:absolute;left:80px;top:220px;width:440px"><h1>Two finishes</h1><p>Classic ivory or Noir — elegant serif typography that matches high-end listings.</p></div>
   <img class="sh" src="${klasik}" style="left:560px;top:50px;width:320px;height:700px;object-fit:cover;object-position:top"><img class="sh" src="${noir}" style="left:910px;top:80px;width:320px;height:700px;object-fit:cover;object-position:top">`],
  ['3-gizlilik.png', `<div style="position:absolute;left:80px;top:180px;width:520px"><h1>Private by design</h1><p>Runs only when you click. No account, no server — the page is read locally and your branding stays in Chrome.</p><p>EN · DE · TR · prices, m², rooms detected automatically.</p></div>
   <img class="sh" src="${noir}" style="left:720px;top:40px;width:470px;height:720px;object-fit:cover;object-position:center 30%">`],
];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
for (const [f, html] of shots) { await page.setContent(`<style>${base}</style>${html}`); await page.screenshot({ path: join(out, f) }); }
await page.setViewportSize({ width: 440, height: 280 });
await page.setContent(`<style>${base}body{background:#1d1c1a;color:#f3eee5}</style><img src="${icon}" style="position:absolute;left:30px;top:40px;width:64px"><div style="position:absolute;left:30px;top:120px;font:400 34px/1.1 Georgia,serif">Listing to<br>Luxury Brochure</div><div style="position:absolute;left:30px;top:215px;font-size:14px;letter-spacing:.12em;color:#c9a35c;text-transform:uppercase">One-click A4 brochures</div><img src="${klasik}" style="position:absolute;right:-20px;top:30px;width:150px;height:260px;object-fit:cover;object-position:top;border-radius:4px;transform:rotate(4deg)">`);
await page.screenshot({ path: join(out, 'tanitim-440x280.png') });
await browser.close();
console.log('chrome-store görselleri hazır');
