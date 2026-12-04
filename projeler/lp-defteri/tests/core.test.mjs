import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../app/core.js';
const T = '2026-12-04';
const near = (a, b, e = 1e-4) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('XIRR bilinen değerler', () => {
  near(C.xirr([{ date: '2020-01-01', amount: -1000 }, { date: '2021-01-01', amount: 1100 }]), 0.1, 1e-3); // 366 gün → ~%9.97
  near(C.xirr([{ date: '2020-01-01', amount: -100 }, { date: '2022-01-01', amount: 121 }]), 0.1, 2e-3);
  // Excel örneği (XIRR dokümantasyonu): 0.373362535
  near(C.xirr([{ date: '2008-01-01', amount: -10000 }, { date: '2008-03-01', amount: 2750 }, { date: '2008-10-30', amount: 4250 }, { date: '2009-02-15', amount: 3250 }, { date: '2009-04-01', amount: 2750 }]), 0.373362535, 1e-6);
  assert.equal(C.xirr([{ date: '2020-01-01', amount: -1 }]), null);
  near(C.xirr([{ date: '2020-01-01', amount: -1000 }, { date: '2021-01-01', amount: 100 }]), -0.9, 2e-3);
});

test('fon metrikleri: DPI/RVPI/TVPI, açık taahhüt, NAV sonrası akış düzeltmesi, gelecek tarih hariç', () => {
  const f = { id: 'a', commitment: 1000 };
  const flows = [
    { fundId: 'a', date: '2022-01-01', kind: 'call', amount: 400 },
    { fundId: 'a', date: '2023-01-01', kind: 'nav', amount: 450 },
    { fundId: 'a', date: '2024-01-01', kind: 'call', amount: 100 },
    { fundId: 'a', date: '2025-01-01', kind: 'distribution', amount: 200 },
    { fundId: 'a', date: '2027-01-01', kind: 'call', amount: 999 },
    { fundId: 'a', date: '2027-02-01', kind: 'expected', amount: 150 },
    { fundId: 'b', date: '2022-01-01', kind: 'call', amount: 5 },
  ];
  const m = C.fundMetrics(f, flows, T);
  assert.equal(m.paidIn, 500); assert.equal(m.distributed, 200); assert.equal(m.nav, 350); assert.equal(m.navEstimated, true);
  assert.equal(m.unfunded, 500); near(m.dpi, 0.4); near(m.rvpi, 0.7); near(m.tvpi, 1.1); near(m.calledPct, 0.5);
  assert.equal(m.expected.length, 1);
  assert.ok(m.irr > 0 && m.irr < 0.1);
});

test('NAV yoksa maliyet (ödenen − dağıtılan) kullanılır', () => {
  const m = C.fundMetrics({ id: 'x', commitment: 0 }, [{ fundId: 'x', date: '2025-01-01', kind: 'call', amount: 100 }], T);
  assert.equal(m.nav, 100); assert.equal(m.navEstimated, true); assert.equal(m.unfunded, 0); near(m.tvpi, 1);
});

test('portföy: döviz çevirimi, 90 günlük çağrılar, J-eğrisi', () => {
  const funds = [{ id: 'e', name: 'E', commitment: 100, currency: 'EUR', fxToBase: 1 }, { id: 'u', name: 'U', commitment: 100, currency: 'USD', fxToBase: 0.5 }];
  const flows = [
    { fundId: 'e', date: '2025-01-01', kind: 'call', amount: 50 }, { fundId: 'u', date: '2025-01-01', kind: 'call', amount: 40 },
    { fundId: 'u', date: '2026-01-01', kind: 'distribution', amount: 20 },
    { fundId: 'e', date: '2027-01-15', kind: 'expected', amount: 10 }, { fundId: 'u', date: '2027-06-01', kind: 'expected', amount: 10 },
  ];
  const p = C.portfolio(funds, flows, T);
  assert.equal(p.paidIn, 70); assert.equal(p.distributed, 10); assert.equal(p.commitment, 150); assert.equal(p.unfunded, 50 + 30);
  assert.equal(p.callsNext90, 10); assert.equal(p.upcoming.length, 2); assert.equal(p.upcoming[0].fundName, 'E');
  assert.deepEqual(C.jCurve(funds, flows, T), [{ date: '2025-01-01', value: -70 }, { date: '2026-01-01', value: -60 }]);
});

test('CSV içe aktarma: takma adlar, yeni fon, geçersiz satır atlanır; dışa aktarma formül güvenli', () => {
  const rows = C.parseCSV('Datum;Fonds;Typ;Betrag;Currency\n2024-01-02;Alpha I;Kapitalabruf;"10.000";EUR\n2024-05-02;Alpha I;Ausschüttung;2500,5;EUR\nbad;Alpha I;call;5;EUR\n2024-06-01;=cmd;call;1;USD\n');
  let i = 0; const { newFunds, newFlows, skipped } = C.importFlows(rows, [], () => 'id' + i++);
  assert.equal(newFunds.length, 2); assert.equal(newFlows.length, 3); assert.equal(skipped, 1);
  assert.equal(newFlows[0].amount, 10000); assert.equal(newFlows[1].amount, 2500.5); assert.equal(newFlows[1].kind, 'distribution');
  const csv = C.flowsCSV(newFunds, newFlows);
  assert.ok(csv.includes("'=cmd")); assert.ok(csv.startsWith('date,fund,type,amount,currency'));
});

test('şifreleme ve veri temizleme', async () => {
  const { blob } = await C.createVault({ funds: [{ name: 'Secret Fund' }] }, 'parola-123456');
  assert.ok(!JSON.stringify(blob).includes('Secret'));
  assert.equal((await C.openVault(blob, 'parola-123456')).data.funds[0].name, 'Secret Fund');
  await assert.rejects(C.openVault(blob, 'x'), /wrong-pass/);
  await assert.rejects(C.openVault({ ...blob, app: 'varlik-kasasi' }, 'parola-123456'), /format/);
  const d = C.sanitizeData({ funds: [{ id: 'a', name: 'A', type: '<x>', currency: 'eur', fxToBase: -1 }], flows: [{ fundId: 'a', date: '2025-01-01', kind: 'call', amount: 5 }, { fundId: 'zz', date: '2025-01-01', kind: 'call', amount: 5 }, { fundId: 'a', date: '2025-01-01', kind: 'hack', amount: 5 }] });
  assert.equal(d.funds[0].type, 'fund'); assert.equal(d.funds[0].currency, 'EUR'); assert.equal(d.funds[0].fxToBase, 1); assert.equal(d.flows.length, 1);
});

test('örnek veri tutarlı', () => {
  const d = C.sampleData(T); const p = C.portfolio(d.funds, d.flows, T);
  assert.ok(p.tvpi > 1 && p.irr > 0 && p.upcoming.length === 2);
});

test('denetim: parseNumber ondalık, CSV mükerrer ve para birimi, bozuk kasa', async () => {
  assert.equal(C.parseNumber('0.125'), 0.125);
  assert.equal(C.parseNumber('1234.567'), 1234.567);
  assert.equal(C.parseNumber('10.000'), 10000);
  assert.equal(C.parseNumber('-2,500'), -2500);
  let i = 0; const id = () => 'id' + i++;
  const rows = [{ date: '2024-01-01', fund: 'A', type: 'call', amount: '100', currency: 'USD' }, { date: '2024-01-01', fund: 'B', type: 'call', amount: '5', currency: 'US$' }];
  const a = C.importFlows(rows, [], id);
  assert.equal(a.newFunds.length, 1); assert.equal(a.newFunds[0].currency, 'USD'); assert.equal(a.skipped, 1);
  const b = C.importFlows(rows.slice(0, 1), a.newFunds, id, a.newFlows);
  assert.equal(b.newFlows.length, 0); assert.equal(b.skipped, 1);
  await assert.rejects(C.openVault({ app: 'lp-ledger', iter: 100000, salt: '!!!', iv: 'x', ct: 'x' }, 'p'), /format/);
});
