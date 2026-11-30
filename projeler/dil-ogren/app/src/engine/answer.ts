export type Verdict = 'correct' | 'typo' | 'wrong';

const strip = (s: string) =>
  s.normalize('NFKC').toLocaleLowerCase()
    .replace(/[’'`´]/g, "'")
    .replace(/[.,!?¡¿;:"«»„“”。、！？]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const fold = (s: string) =>
  strip(s).replace(/ı/g, 'i').replace(/ß/g, 'ss').replace(/œ/g, 'oe').normalize('NFD').replace(/\p{M}/gu, '');

export function distance(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Yazılı cevabı kontrol eder. Aksan/küçük yazım hatası "typo" sayılır (doğru kabul edilir, uyarı gösterilir). */
export function check(given: string, accepted: string[]): Verdict {
  const g = strip(given);
  if (!g) return 'wrong';
  if (accepted.some((a) => strip(a) === g)) return 'correct';
  const gf = fold(given);
  for (const a of accepted) {
    const af = fold(a);
    if (af === gf) return 'typo';
    if (af.length >= 5 && distance(af, gf) <= 1) return 'typo';
  }
  return 'wrong';
}
