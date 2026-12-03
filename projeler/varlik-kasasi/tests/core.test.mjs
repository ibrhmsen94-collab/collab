import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/core.js';

const T = '2026-12-03';
const items = [
  { id: 'a', type: 'watch', name: 'W', purchasePrice: 1000, currentValue: 1500, insuredValue: 1000, nextService: '2026-12-10', insuranceRenewal: '2026-11-30' },
  { id: 'b', type: 'wine', name: 'V', quantity: 6, purchasePrice: 100, currentValue: '', drinkFrom: 2020, drinkTo: 2026 },
  { id: 'c', type: 'wine', name: 'X', quantity: 0, purchasePrice: 100, drinkTo: 2020 },
  { id: 'd', type: 'art', name: 'A', purchasePrice: 5000, currentValue: 4000 },
];

test('değer ve toplamlar (şarap adetle çarpılır, boş değerde alış fiyatı)', () => {
  assert.equal(C.itemValue(items[1]), 600);
  assert.equal(C.itemValue(items[2]), 0);
  const t = C.totals(items);
  assert.equal(t.value, 1500 + 600 + 0 + 4000);
  assert.equal(t.cost, 1000 + 600 + 0 + 5000);
  assert.equal(t.byType.wine.count, 6);
  assert.ok(Math.abs(t.gainPct - (-500 / 6600) * 100) < 1e-9);
});

test('içme penceresi durumları', () => {
  assert.equal(C.drinkStatus(items[1], T), 'last');
  assert.equal(C.drinkStatus({ type: 'wine', drinkFrom: 2030 }, T), 'early');
  assert.equal(C.drinkStatus({ type: 'wine', drinkFrom: 2020, drinkTo: 2030 }, T), 'ready');
  assert.equal(C.drinkStatus(items[2], T), 'past');
  assert.equal(C.drinkStatus({ type: 'wine' }, T), null);
  assert.equal(C.drinkStatus(items[0], T), null);
});

test('hatırlatmalar: gecikmiş önce, stoksuz şarap hariç, ufuk dışı hariç', () => {
  const r = C.reminders([...items, { id: 'e', type: 'car', name: 'C', nextService: '2027-06-01' }], T);
  assert.deepEqual(r.map((x) => [x.id, x.kind]), [['a', 'insuranceRenewal'], ['b', 'drinkLast'], ['a', 'nextService']]);
  assert.equal(r[0].overdue, true);
  assert.equal(r[2].days, 7);
});

test('sigorta açığı', () => {
  const g = C.insuranceGaps(items);
  assert.deepEqual(g.map((x) => [x.id, x.gap]), [['d', 4000], ['b', 600], ['a', 500]]);
});

test('değer geçmişi aynı gün üzerine yazar', () => {
  let it = C.recordValue({ id: 'z', valueHistory: [] }, 10, '2026-01-01');
  it = C.recordValue(it, 12, '2026-01-01');
  it = C.recordValue(it, 'abc', '2026-01-02');
  assert.deepEqual(it.valueHistory, [{ date: '2026-01-01', value: 12 }]);
  assert.equal(it.currentValue, 12);
});

test('CSV: tırnak, noktalı virgül, BOM; CellarTracker eşlemesi', () => {
  const csv = '﻿Wine;Producer;Vintage;Quantity;BeginConsume;EndConsume;Valuation\n"Margaux; ""Grand Vin""";Ch. Margaux;1001;3;2020;9999;500\n;;;;;;\n';
  const rows = C.parseCSV(csv);
  assert.equal(rows.length, 1);
  const [it] = C.importRows(rows, 'wine', () => 'id1');
  assert.equal(it.name, 'Margaux; "Grand Vin"');
  assert.equal(it.vintage, 'NV');
  assert.equal(it.drinkTo, undefined);
  assert.equal(it.currentValue, '500');
  assert.equal(it.type, 'wine');
});

test('CSV dışa → içe aktarım geri dönüşü', () => {
  const src = [{ id: '1', type: 'art', name: 'Line,\n"two"', purchasePrice: 5, notes: 'a;b' }];
  const back = C.importRows(C.parseCSV(C.toCSV(src)), 'other', () => 'n');
  assert.equal(back[0].name, 'Line,\n"two"');
  assert.equal(back[0].type, 'art');
  assert.equal(back[0].notes, 'a;b');
});

test('şifreleme: doğru parola açar, yanlış parola reddedilir, düz metin görünmez', async () => {
  const { blob, key, salt } = await C.createVault({ items: [{ name: 'Secret Rolex' }] }, 'dogru-parola-123');
  assert.ok(!JSON.stringify(blob).includes('Rolex'));
  const o = await C.openVault(blob, 'dogru-parola-123');
  assert.equal(o.data.items[0].name, 'Secret Rolex');
  await assert.rejects(C.openVault(blob, 'yanlis'), /wrong-pass/);
  const blob2 = await C.seal({ items: [] }, key, salt);
  assert.notEqual(blob2.iv, blob.iv);
  assert.deepEqual((await C.openVault(blob2, 'dogru-parola-123')).data, { items: [] });
});

test('büyük veri (fotoğraf) b64 dönüşümü', () => {
  const big = new Uint8Array(300000).map((_, i) => i % 256);
  assert.deepEqual(C.unb64(C.b64(big)), big);
});
