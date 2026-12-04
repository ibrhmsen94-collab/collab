// PDF sayfa sayısı = tasarlanan sayfa sayısı (taşma yok), dosyalar ve görseller mevcut
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'cikti');
const manifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
let fail = 0;
const check = (name, fn) => { try { fn(); console.log('ok  ', name); } catch (e) { fail++; console.log('FAIL', name, e.message); } };
for (const id of ['watch', 'wine', 'legacy']) for (const lang of ['en', 'de']) {
  for (const fmt of ['a4', 'letter']) {
    const f = `${id}-${lang}-${fmt}.pdf`;
    check(f, () => {
      const buf = readFileSync(join(out, f)).toString('latin1');
      const pages = (buf.match(/\/Type\s*\/Page(?!s)/g) || []).length;
      assert.ok(manifest[f] >= 20, 'en az 20 sayfa');
      assert.equal(pages, manifest[f], 'PDF sayfası ≠ tasarım (taşma)');
      const box = buf.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/);
      const [w, h] = fmt === 'a4' ? [595, 842] : [612, 792];
      assert.ok(Math.abs(+box[1] - w) < 2 && Math.abs(+box[2] - h) < 2, `boyut ${box[1]}×${box[2]}`);
    });
  }
  check(`gorseller/${id}-${lang}.png`, () => assert.ok(statSync(join(out, 'gorseller', `${id}-${lang}.png`)).size > 100000));
}
if (fail) { console.log(`${fail} başarısız`); process.exit(1); }
console.log('tümü geçti');
