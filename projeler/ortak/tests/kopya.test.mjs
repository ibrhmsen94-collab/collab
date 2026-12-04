import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../license.js', import.meta.url), 'utf8');
for (const p of ['../../varlik-kasasi/app/license.js', '../../gun-sayaci/app/license.js', '../../lp-defteri/app/license.js', '../../emlak-brosur-eklentisi/extension/license.js'])
  test('lisans kopyası güncel: ' + p, () => assert.equal(readFileSync(new URL(p, import.meta.url), 'utf8'), src));
