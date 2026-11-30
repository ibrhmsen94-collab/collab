// Fino maskotundan uygulama ikonlarını üretir: node scripts/icons.js
const { chromium } = require('playwright');
const path = require('path');
const fox = `
<path d="M150 170 q40 -10 38 -50 q-14 22 -40 26 z" fill="#F2742B"/>
<path d="M40 80 L52 18 L92 62 Z" fill="#F2742B"/><path d="M160 80 L148 18 L108 62 Z" fill="#F2742B"/>
<path d="M52 70 L57 34 L80 60 Z" fill="#2B2118" opacity=".85"/><path d="M148 70 L143 34 L120 60 Z" fill="#2B2118" opacity=".85"/>
<path d="M30 96 Q34 52 100 50 Q166 52 170 96 Q168 150 100 176 Q32 150 30 96 Z" fill="#F2742B"/>
<path d="M44 112 Q70 128 100 120 Q130 128 156 112 Q150 156 100 174 Q50 156 44 112 Z" fill="#FFF4E8"/>
<ellipse cx="80" cy="112" rx="8" ry="10" fill="#2B2118"/><ellipse cx="120" cy="112" rx="8" ry="10" fill="#2B2118"/>
<circle cx="83" cy="108" r="3" fill="#fff"/><circle cx="123" cy="108" r="3" fill="#fff"/>
<ellipse cx="100" cy="130" rx="9" ry="6" fill="#2B2118"/>
<path d="M88 142 q12 12 24 0" stroke="#2B2118" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="62" cy="136" r="7" fill="#FF9F8A" opacity=".6"/><circle cx="138" cy="136" r="7" fill="#FF9F8A" opacity=".6"/>`;
const svg = (size, bg, scale) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 200 200">
${bg ? `<rect width="200" height="200" fill="${bg}"/>` : ''}<g transform="translate(${100 - 100 * scale} ${100 - 100 * scale}) scale(${scale})">${fox}</g></svg>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const out = [['icon.png', 1024, '#FFE7D6', 0.85], ['adaptive-icon.png', 1024, null, 0.6], ['splash-icon.png', 512, null, 0.95], ['favicon.png', 64, '#FFE7D6', 0.95]];
  for (const [name, size, bg, sc] of out) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg(size, bg, sc)}</body></html>`);
    await p.screenshot({ path: path.join(__dirname, '..', 'assets', name), omitBackground: !bg, clip: { x: 0, y: 0, width: size, height: size } });
  }
  await b.close();
})();
