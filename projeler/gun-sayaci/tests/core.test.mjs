import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/core.js';

const T = '2026-12-03';
test('giriş ve çıkış günleri sayılır, çakışan ülkeler ikisine de yazılır', () => {
  const trips = [{ country: 'DE', from: '2026-01-01', to: '2026-01-10' }, { country: 'FR', from: '2026-01-10', to: '2026-01-12' }];
  assert.deepEqual(C.daysByCountry(trips, 2026, T), { DE: 10, FR: 3 });
});
test('yıl sınırı ve devam eden seyahat', () => {
  const trips = [{ country: 'PT', from: '2025-12-30', to: '2026-01-02' }, { country: 'AE', from: '2026-12-01' }];
  assert.deepEqual(C.daysByCountry(trips, 2026, T), { PT: 2, AE: 3 });
  assert.deepEqual(C.daysByCountry(trips, 2025, T), { PT: 2 });
});
test('Schengen 90/180: ayrı ülkeler aynı gün bir kez sayılır, Schengen dışı sayılmaz', () => {
  const trips = [{ country: 'DE', from: '2026-11-01', to: '2026-11-10' }, { country: 'AT', from: '2026-11-10', to: '2026-11-11' }, { country: 'GB', from: '2026-11-12', to: '2026-11-30' }];
  const s = C.schengenStatus(trips, T);
  assert.equal(s.used, 11); assert.equal(s.remaining, 79); assert.equal(s.overstay, false);
});
test('180 gün penceresinin dışındaki günler düşer', () => {
  const trips = [{ country: 'IT', from: '2026-06-05', to: '2026-06-07' }];
  // 2026-12-03'ten geriye 179 gün: 2026-06-07 → pencerede ilk gün
  assert.equal(C.schengenStatus(trips, T).used, 1);
});
test('azami kalış: boş geçmişte 90 gün', () => {
  assert.equal(C.maxStayUntil([], '2027-01-01', T), '2027-03-31');
});
test('azami kalış: önceki kullanım hesaba katılır', () => {
  const trips = [{ country: 'ES', from: '2026-10-01', to: '2026-11-29' }]; // 60 gün
  const until = C.maxStayUntil(trips, '2026-12-10', T);
  // 2026-12-10'dan itibaren 30 gün → 2027-01-08; pencere dışına düşen gün yok (10-01 hâlâ içeride)
  assert.equal(until, '2027-01-08');
});
test('aşım ve sonraki boş gün', () => {
  const trips = [{ country: 'FR', from: '2026-08-01', to: '2026-11-15' }]; // 107 gün
  const s = C.schengenStatus(trips, T);
  assert.equal(s.used, 107); assert.equal(s.overstay, true); assert.equal(s.remaining, 0);
  assert.equal(C.maxStayUntil(trips, T, T), null);
  const free = C.nextFreeDay(trips, T);
  assert.ok(free > T);
  // free gününde kullanım < 90
  const days = C.schengenDays(C.presence(trips, T));
  assert.ok(C.usedOn(days, free) < 90 && C.usedOn(days, C.addDays(free, -1)) >= 90);
});
test('183 gün uyarıları', () => {
  assert.deepEqual(C.residencyAlerts({ DE: 190, ES: 160, IT: 20 }), [
    { country: 'DE', days: 190, level: 'over', left: 0 },
    { country: 'ES', days: 160, level: 'near', left: 23 },
  ]);
});
test('check-in: dün biten seyahati uzatır, yoksa yeni açar', () => {
  let trips = [{ id: '1', country: 'DE', from: '2026-11-20', to: '2026-12-02' }];
  trips = C.checkIn(trips, 'DE', T, () => 'x');
  assert.equal(trips.length, 1); assert.equal(trips[0].to, T);
  trips = C.checkIn(trips, 'CH', T, () => 'y');
  assert.equal(trips.length, 2); assert.deepEqual(trips[1], { id: 'y', country: 'CH', from: T, to: T });
});
test('geçersiz kayıtlar yok sayılır', () => {
  assert.deepEqual(C.daysByCountry([{ country: 'DE', from: 'x' }, { country: 'DE', from: '2026-02-02', to: '2026-02-01' }], 2026, T), {});
});

test('check-in: başka ülkedeki devam eden seyahat kapanır, aynı ülkedeki devam eden açık kalır', () => {
  let trips = [{ id: '1', country: 'TR', from: '2026-11-01', to: '' }];
  trips = C.checkIn(trips, 'DE', T, () => 'n');
  assert.equal(trips[0].to, T);
  assert.deepEqual(C.daysByCountry(trips, 2026, '2026-12-31'), { TR: 33, DE: 1 });
  const again = C.checkIn([{ id: '2', country: 'DE', from: '2026-11-01', to: '' }], 'DE', T, () => 'z');
  assert.equal(again.length, 1); assert.equal(again[0].to, '');
});
test('geçersiz takvim tarihleri ve çok eski tarihler reddedilir; uzun seyahat hızlı', () => {
  assert.equal(C.valid('2023-02-29'), false); assert.equal(C.valid('2024-02-29'), true); assert.equal(C.valid('2024-02-30'), false); assert.equal(C.valid('0001-01-01'), false);
  const t0 = Date.now();
  C.schengenStatus([{ country: 'DE', from: '1900-01-01', to: '' }], T);
  C.daysByCountry([{ country: 'DE', from: '1900-01-01', to: '' }], 2026, T);
  assert.ok(Date.now() - t0 < 500);
});
