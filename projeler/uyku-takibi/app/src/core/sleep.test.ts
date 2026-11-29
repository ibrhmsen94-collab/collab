import { inferSleep, recordUsage } from './passive';
import { MIN, NO_DATA, appendMinute, accelToActivity, asleepSoFar, dbToLevel, nextAt, scoreSleep, suggestedBedtime, summarize, wakeDecision } from './sleep';
import { trend, nights, hm, clock } from './stats';
import { parseData, sanitizeSession, serialize, withSession, emptyData } from './storage';
import { DEFAULT_SETTINGS, type Session } from './types';

const T0 = new Date(2026, 10, 28, 23, 0).getTime(); // 28 Kasım 23:00 yerel
const S = { ...DEFAULT_SETTINGS, goalMin: 420, wakeMin: 420, smartWindow: 30, wakeWhenRested: true };

/** 15 dk uyanık, sonra uyku (90 dk döngüde 20 dk derin + hafif hareket), sondan 10 dk uyanık. */
function night(minutes: number): number[] {
  const a: number[] = [];
  for (let i = 0; i < minutes; i++) {
    if (i < 15 || i >= minutes - 10) a.push(0.6);
    else {
      const c = (i - 15) % 90;
      a.push(c < 20 ? 0 : c % 7 === 0 ? 0.15 : 0.04);
    }
  }
  return a;
}

describe('accelToActivity', () => {
  it('hareketsiz telefon ≈ 0, sallanan telefon yüksek', () => {
    const still = Array.from({ length: 600 }, () => ({ x: 0, y: 0, z: 1 + (Math.random() - 0.5) * 0.002 }));
    const moving = Array.from({ length: 600 }, (_, i) => ({ x: Math.sin(i) * 0.3, y: 0, z: 1 }));
    expect(accelToActivity(still)).toBeLessThan(0.05);
    expect(accelToActivity(moving)).toBeGreaterThan(0.5);
    expect(accelToActivity([])).toBe(-1); // veri yok ≠ hareketsiz
  });
  it('dB → seviye sınırlı', () => {
    expect(dbToLevel(-160)).toBe(0);
    expect(dbToLevel(0)).toBe(1);
    expect(dbToLevel(NaN)).toBe(0);
  });
});

describe('scoreSleep / summarize', () => {
  it('uyku başlangıcını, süresini ve evreleri bulur', () => {
    const act = night(480);
    const s: Session = { id: 'a', start: T0, end: T0 + 480 * MIN, source: 'sensor', activity: act };
    const r = summarize(s, 420);
    expect(r.latencyMin).toBeGreaterThanOrEqual(13);
    expect(r.latencyMin).toBeLessThanOrEqual(20);
    expect(r.asleepMin).toBeGreaterThan(440);
    expect(r.deepMin).toBeGreaterThan(60);
    expect(r.lightMin).toBeGreaterThan(r.deepMin);
    expect(r.score).toBeGreaterThan(80);
    expect(r.efficiency).toBeGreaterThan(0.9);
  });
  it('sürekli hareket = uyku yok', () => {
    const s: Session = { id: 'b', start: T0, end: T0 + 120 * MIN, source: 'sensor', activity: Array(120).fill(0.7) };
    const r = summarize(s, 420);
    expect(r.asleepMin).toBe(0);
    expect(r.score).toBe(0);
  });
  it('kısa uyku parçaları uyanık sayılır (Webster)', () => {
    const a = [...Array(10).fill(0.8), 0, 0, ...Array(10).fill(0.8)];
    expect(scoreSleep(a).slice(10, 12)).toEqual([false, false]);
  });
  it('gece ortası uyanmaları sayar', () => {
    const a = night(480);
    for (let i = 200; i < 210; i++) a[i] = 0.9;
    const r = summarize({ id: 'c', start: T0, end: T0 + 480 * MIN, source: 'sensor', activity: a }, 420);
    expect(r.awakenings).toBe(1);
  });
  it('pasif oturum süre kadar uyku sayılır', () => {
    const r = summarize({ id: 'd', start: T0, end: T0 + 420 * MIN, source: 'passive', activity: [] }, 420);
    expect(r.asleepMin).toBe(420);
    expect(r.score).toBe(85);
  });
});

describe('wakeDecision (akıllı alarm / yeterli uyku)', () => {
  const deadline = nextAt(T0, S.wakeMin); // 29 Kasım 07:00
  it('en geç saat gelince her durumda uyandırır', () => {
    expect(wakeDecision([0, 0, 0], T0, deadline, S)).toBe('deadline');
  });
  it('pencere içinde hafif uykuda uyandırır, derin uykuda bekler', () => {
    const t = deadline - 20 * MIN;
    expect(wakeDecision([0, 0, 0], T0, t, S)).toBeNull();
    expect(wakeDecision([0.1, 0.2, 0.1], T0, t, S)).toBe('smart');
    expect(wakeDecision([0.1, 0.2, 0.1], T0, deadline - 40 * MIN, { ...S, wakeWhenRested: false })).toBeNull();
  });
  it('hedef uyku dolunca hafif uykuda "yeterli uyku" der', () => {
    const act = night(470).slice(0, 460);
    act.push(0.2, 0.2, 0.2);
    expect(asleepSoFar(act)).toBeGreaterThanOrEqual(420);
    const t = T0 + act.length * MIN; // ~06:43 değil, pencere dışı olsun diye pencereyi kapat
    expect(wakeDecision(act, T0, t, { ...S, smartWindow: 0 })).toBe('rested');
    expect(wakeDecision(act, T0, t, { ...S, smartWindow: 0, wakeWhenRested: false })).toBeNull();
  });
  it('yatış önerisi gece yarısını sarar', () => {
    expect(suggestedBedtime({ wakeMin: 420, goalMin: 480 })).toBe(1440 - 75);
    expect(clock(suggestedBedtime({ wakeMin: 420, goalMin: 480 }))).toBe('22:45');
  });
});

describe('pasif tahmin', () => {
  it('gece en uzun kullanılmama aralığını bulur', () => {
    let ev = recordUsage([], { t: T0 - 60 * MIN, active: true });
    ev = recordUsage(ev, { t: T0, active: false });
    ev = recordUsage(ev, { t: T0 + 7.5 * 60 * MIN, active: true });
    ev = recordUsage(ev, { t: T0 + 7.5 * 60 * MIN + 1, active: true }); // birleşir
    expect(ev).toHaveLength(3);
    expect(inferSleep(ev, T0 + 9 * 60 * MIN, [])).toEqual({ start: T0, end: T0 + 7.5 * 60 * MIN });
  });
  it('gündüz uzun boşluk veya kayıtlı oturumla çakışma aday değildir', () => {
    const day = new Date(2026, 10, 28, 9, 0).getTime();
    const ev = [{ t: day, active: false }, { t: day + 5 * 60 * MIN, active: true }];
    expect(inferSleep(ev, day + 6 * 60 * MIN, [])).toBeNull();
    const ev2 = [{ t: T0, active: false }, { t: T0 + 8 * 60 * MIN, active: true }];
    const existing: Session[] = [{ id: 'x', start: T0 + MIN, end: T0 + 60 * MIN, source: 'sensor', activity: [] }];
    expect(inferSleep(ev2, T0 + 9 * 60 * MIN, existing)).toBeNull();
  });
});

describe('istatistik', () => {
  it('ortalama, borç ve düzenlilik', () => {
    const list: Session[] = [0, 1, 2].map((d) => ({
      id: `n${d}`, start: T0 - d * 1440 * MIN, end: T0 - d * 1440 * MIN + 360 * MIN, source: 'manual', activity: [],
    }));
    const tr = trend(nights(list, 420), T0 + 400 * MIN, 420);
    expect(tr.count).toBe(3);
    expect(tr.avgAsleep).toBe(360);
    expect(tr.debt).toBe(180);
    expect(tr.bedtimeSd).toBe(0);
    expect(clock(tr.avgBedtime!)).toBe('23:00');
    expect(hm(450)).toBe('7:30');
  });
});

describe('depolama', () => {
  it('gidiş-dönüş ve doğrulama', () => {
    const d = emptyData();
    d.sessions = withSession([], { id: 'a', start: T0, end: T0 + 60 * MIN, source: 'sensor', activity: [0.1, 2, -1], noise: [0.5] });
    const back = parseData(serialize(d));
    expect(back.sessions[0].activity).toEqual([0.1, 1, -1]);
    expect(() => parseData('[]')).toThrow();
    expect(() => parseData('{"version":2,"sessions":[]}')).toThrow();
  });
  it('geçersiz oturumlar ve ayarlar atılır/sınırlanır', () => {
    expect(sanitizeSession({ start: 10, end: 5, source: 'sensor' })).toBeNull();
    expect(sanitizeSession({ start: 0, end: 2 * 86_400_000, source: 'sensor' })).toBeNull();
    expect(sanitizeSession({ start: 0, end: 1000, source: 'evil' })).toBeNull();
    expect(sanitizeSession({ id: '<script>', start: 0, end: 1000, source: 'manual' })!.id).toBe('s0');
    const p = parseData(JSON.stringify({ version: 1, sessions: [], settings: { goalMin: 99999, lang: 'xx' } }));
    expect(p.settings.goalMin).toBe(720);
    expect(p.settings.lang).toBe('tr');
  });
  it('çakışan oturum eskisinin yerini alır', () => {
    const a: Session = { id: 'a', start: T0, end: T0 + 60 * MIN, source: 'passive', activity: [] };
    const b: Session = { id: 'b', start: T0 + 30 * MIN, end: T0 + 90 * MIN, source: 'sensor', activity: [] };
    expect(withSession([a], b).map((x) => x.id)).toEqual(['b']);
  });
});

describe('eksik dakikalar', () => {
  it('atlanan dakikalar NO_DATA ile doldurulur, saatler kaymaz', () => {
    let a: number[] = [];
    a = appendMinute(a, T0, T0 + 1 * MIN, 0.2);
    a = appendMinute(a, T0, T0 + 2 * MIN, 0.3);
    a = appendMinute(a, T0, T0 + 6 * MIN, 0.4); // 3 dakika kayıp
    expect(a).toEqual([0.2, 0.3, NO_DATA, NO_DATA, NO_DATA, 0.4]);
    expect(appendMinute(a, T0, T0 + 6 * MIN, 0.5)).toHaveLength(7); // aynı dakikada erken tetik: sırayla eklenir
  });
  it('veri yok derin uyku sayılmaz', () => {
    const r = summarize({ id: 'u', start: T0, end: T0 + 120 * MIN, source: 'sensor', activity: [...Array(20).fill(0), ...Array(100).fill(NO_DATA)] }, 420);
    expect(r.deepMin).toBeLessThanOrEqual(25);
    expect(r.lightMin).toBeGreaterThan(90);
  });
  it('tamamen veri yoksa evre üretilmez', () => {
    const r = summarize({ id: 'v', start: T0, end: T0 + 60 * MIN, source: 'sensor', activity: Array(60).fill(NO_DATA) }, 420);
    expect(r.stages).toEqual([]);
  });
});
