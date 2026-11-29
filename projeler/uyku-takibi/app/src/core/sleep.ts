/**
 * Uyku algılama çekirdeği (saf fonksiyonlar, cihazdan bağımsız, test edilebilir).
 *
 * Yöntem: aktigrafi. Telefon yatakta dururken ivmeölçerden dakika başına hareket yoğunluğu çıkarılır,
 * Cole-Kripke ağırlıklı pencere ile her dakika uyku/uyanık sınıflanır, Webster kuralıyla düzeltilir.
 * Sleep Cycle / Pillow gibi uygulamaların telefon tabanlı modu ve bilek aktigrafisi ile aynı prensip.
 * Derin uyku = uzun süreli neredeyse hareketsizlik; REM hareketle ayırt edilemediğinden "hafif" içinde sayılır.
 */
import type { Session, Settings, Stage } from './types';

export const MIN = 60_000;

export interface Vec { x: number; y: number; z: number }

/**
 * Bir dakikalık ivme örneklerinden (g cinsinden) 0–1 arası hareket yoğunluğu.
 * Yerçekimi bileşeni ardışık büyüklük farkıyla atılır; ~0.02 g ortalama değişim tam hareket sayılır.
 */
export function accelToActivity(samples: Vec[]): number {
  // Örnek gelmediyse (ekran kapalı, uygulama askıda, sensör yok) "veri yok"; hareketsizlik sayılmaz.
  if (samples.length < 2) return NO_DATA;
  let sum = 0;
  let prev = Math.hypot(samples[0].x, samples[0].y, samples[0].z);
  for (let i = 1; i < samples.length; i++) {
    const m = Math.hypot(samples[i].x, samples[i].y, samples[i].z);
    if (Number.isFinite(m)) {
      sum += Math.abs(m - prev);
      prev = m;
    }
  }
  const mean = sum / (samples.length - 1);
  // Sensör gürültü tabanının (~0.002 g) altı sıfır sayılır
  return clamp01((mean - 0.002) / 0.02);
}

/** Ses seviyesi (dBFS, −160…0) → 0–1. −60 dB altı sessiz kabul edilir. */
export function dbToLevel(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return clamp01((db + 60) / 50);
}

/** Ölçüm olmayan dakika. */
export const NO_DATA = -1;
/** Veri olmayan dakikalar hafif uyku düzeyinde varsayılır: derin uyku şişirilmez, uyanıklık da uydurulmaz. */
const UNKNOWN_LEVEL = 0.1;
const norm = (a: number[]) => a.map((x) => (x < 0 ? UNKNOWN_LEVEL : x));
export const hasData = (a: number[]) => a.some((x) => x >= 0);

/**
 * Dakika dizisini zamanla hizalı tutar: `now` anına kadar atlanan dakikaları NO_DATA ile doldurup değeri ekler.
 * Uygulama kapanıp yeniden açıldığında evre saatleri kaymaz.
 */
export function appendMinute(activity: number[], start: number, now: number, value: number): number[] {
  const idx = Math.min(1439, Math.floor((now - start) / MIN) - 1);
  if (idx < activity.length) return activity.length >= 1440 ? activity : [...activity, value];
  const out = activity.slice();
  while (out.length < idx) out.push(NO_DATA);
  out.push(value);
  return out;
}

const CK = [404, 598, 326, 441, 1408, 508, 350];
const CK_SUM = CK.reduce((a, b) => a + b, 0);
/** Ağırlıklı aktivite bu eşiğin altındaysa dakika "uyku" sayılır. */
export const SLEEP_THRESHOLD = 0.12;
const DEEP_THRESHOLD = 0.03;
const LIGHT_MOVE = 0.08;
/** Uykuya dalış: en az bu kadar ardışık uyku dakikası */
const ONSET_RUN = 10;

/** Her dakika için uyku (true) / uyanık (false). */
export function scoreSleep(input: number[]): boolean[] {
  const activity = norm(input);
  const n = activity.length;
  const raw = activity.map((_, t) => {
    let d = 0;
    let w = 0;
    for (let k = 0; k < CK.length; k++) {
      const i = t + k - 4;
      if (i >= 0 && i < n) {
        d += CK[k] * activity[i];
        w += CK[k];
      }
    }
    return d / (w || CK_SUM) < SLEEP_THRESHOLD;
  });
  // Webster düzeltmesi: uyanıklık arasındaki 3 dakikadan kısa uyku parçaları uyanık sayılır.
  const out = raw.slice();
  let i = 0;
  while (i < n) {
    if (!out[i]) { i++; continue; }
    let j = i;
    while (j < n && out[j]) j++;
    const boundedByWake = i > 0 && j < n;
    if (boundedByWake && j - i < 3) for (let k = i; k < j; k++) out[k] = false;
    i = j;
  }
  return out;
}

export function stages(input: number[]): Stage[] {
  const sleep = scoreSleep(input);
  const activity = input.map((x) => (x < 0 ? 1 : x)); // veri yoksa derin sayılmaz
  return sleep.map((s, t) => {
    if (!s) return 'awake';
    let sum = 0;
    let cnt = 0;
    for (let i = Math.max(0, t - 5); i <= Math.min(activity.length - 1, t + 5); i++) {
      sum += activity[i];
      cnt++;
    }
    return sum / cnt < DEEP_THRESHOLD ? 'deep' : 'light';
  });
}

export interface Summary {
  inBedMin: number;
  asleepMin: number;
  latencyMin: number;
  efficiency: number;
  awakenings: number;
  deepMin: number;
  lightMin: number;
  awakeMin: number;
  /** Uykuya dalış ve son uyanış zamanı (ms) */
  sleepStart: number;
  sleepEnd: number;
  /** 0–100 */
  score: number;
  stages: Stage[];
  /** Ses seviyesi 0.5'i geçen dakika sayısı (horlama/gürültü göstergesi) */
  noisyMin: number;
}

export function summarize(s: Session, goalMin: number): Summary {
  const inBedMin = Math.max(0, Math.round((s.end - s.start) / MIN));
  const noisyMin = (s.noise ?? []).filter((x) => x >= 0.5).length;
  if (!hasData(s.activity)) {
    // Pasif/elle: evre bilgisi yok, tüm süre uyku sayılır.
    const score = Math.round(clamp01(inBedMin / goalMin) * 85);
    return {
      inBedMin, asleepMin: inBedMin, latencyMin: 0, efficiency: 1, awakenings: 0,
      deepMin: 0, lightMin: 0, awakeMin: 0, sleepStart: s.start, sleepEnd: s.end, score, stages: [], noisyMin,
    };
  }
  const st = stages(s.activity);
  const sleep = st.map((x) => x !== 'awake');
  const onset = findOnset(sleep);
  if (onset < 0) {
    return {
      inBedMin, asleepMin: 0, latencyMin: inBedMin, efficiency: 0, awakenings: 0,
      deepMin: 0, lightMin: 0, awakeMin: st.length, sleepStart: s.start, sleepEnd: s.start, score: 0, stages: st, noisyMin,
    };
  }
  const last = sleep.lastIndexOf(true);
  let asleep = 0;
  let deep = 0;
  let awakenings = 0;
  let wakeRun = 0;
  for (let i = onset; i <= last; i++) {
    if (sleep[i]) {
      asleep++;
      if (st[i] === 'deep') deep++;
      if (wakeRun >= 2) awakenings++;
      wakeRun = 0;
    } else wakeRun++;
  }
  const efficiency = inBedMin ? asleep / inBedMin : 0;
  const deepShare = asleep ? deep / asleep : 0;
  const score = Math.round(
    50 * clamp01(asleep / goalMin)
    + 25 * clamp01((efficiency - 0.6) / 0.3)
    + 10 * clamp01(deepShare / 0.2)
    + 15 * clamp01(1 - awakenings / 6),
  );
  return {
    inBedMin, asleepMin: asleep, latencyMin: onset, efficiency, awakenings,
    deepMin: deep, lightMin: asleep - deep, awakeMin: st.length - asleep,
    sleepStart: s.start + onset * MIN, sleepEnd: s.start + (last + 1) * MIN,
    score, stages: st, noisyMin,
  };
}

function findOnset(sleep: boolean[]): number {
  let run = 0;
  for (let i = 0; i < sleep.length; i++) {
    run = sleep[i] ? run + 1 : 0;
    if (run >= ONSET_RUN) return i - ONSET_RUN + 1;
  }
  return -1;
}

/** `from` sonrasındaki ilk "gece yarısından itibaren m dakika" anı (yerel saat). */
export function nextAt(from: number, minuteOfDay: number): number {
  const d = new Date(from);
  d.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
  if (d.getTime() <= from) d.setDate(d.getDate() + 1);
  return d.getTime();
}

export type WakeReason = 'deadline' | 'smart' | 'rested';

/**
 * Takip sırasında her dakika çağrılır: şimdi uyandırmalı mı?
 * - deadline: en geç kalkış saati geldi
 * - smart: akıllı pencere içindeyiz ve kullanıcı hafif uykuda (hareket var)
 * - rested: hedef uyku süresi doldu ve hafif uykuda (yeterli uyku algılandı)
 */
export function wakeDecision(activity: number[], start: number, now: number, s: Settings): WakeReason | null {
  const deadline = nextAt(start, s.wakeMin);
  if (now >= deadline) return 'deadline';
  const recent = norm(activity.slice(-3));
  const lightNow = recent.length === 3 && recent.reduce((a, b) => a + b, 0) / 3 >= LIGHT_MOVE;
  if (!lightNow) return null;
  if (s.smartWindow > 0 && now >= deadline - s.smartWindow * MIN) return 'smart';
  if (s.wakeWhenRested && asleepSoFar(activity) >= s.goalMin) return 'rested';
  return null;
}

export function asleepSoFar(activity: number[]): number {
  const sleep = scoreSleep(activity);
  const onset = findOnset(sleep);
  return onset < 0 ? 0 : sleep.slice(onset).filter(Boolean).length;
}

/** Önerilen yatış saati (gece yarısından dakika): kalkış − hedef − ~15 dk dalış süresi. */
export function suggestedBedtime(s: Pick<Settings, 'wakeMin' | 'goalMin'>): number {
  return mod(s.wakeMin - s.goalMin - 15, 1440);
}

export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
