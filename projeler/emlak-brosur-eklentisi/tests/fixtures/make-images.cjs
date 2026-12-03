// Test görsellerini üretir (renk geçişli "fotoğraflar")
const { chromium } = require('playwright');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
  const pal = [['#c9b79c', '#6b8fb5'], ['#e8dcc7', '#8a6f4e'], ['#9fb8a8', '#2f4f4f'], ['#f2e6d0', '#b5835a'], ['#d6d2c4', '#45505c'], ['#bcd4e6', '#f5f0e6'], ['#efe3cf', '#7d6b57']];
  for (const [i, [a, c]] of pal.entries()) {
    await p.setContent(`<div style="width:1200px;height:800px;background:linear-gradient(160deg,${a},${c});position:relative"><div style="position:absolute;left:300px;top:330px;width:600px;height:300px;background:#fff8;border-top:12px solid #0002"></div><div style="position:absolute;left:250px;top:200px;border-left:350px solid transparent;border-right:350px solid transparent;border-bottom:140px solid #fff6"></div></div><style>body{margin:0}</style>`);
    await p.screenshot({ path: `${out}/photo${i + 1}.jpg`, type: 'jpeg', quality: 80 });
  }
  await b.close();
})();
