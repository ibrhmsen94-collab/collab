// Grafik geometrisi (saf): değerleri SVG yoluna çevirir.

/** En fazla n nokta: eşit aralıklı örnekleme, ilk/son nokta korunur. */
export function downsample<T>(xs: T[], n: number): T[] {
  if (xs.length <= n || n < 2) return xs;
  const out: T[] = [];
  const step = (xs.length - 1) / (n - 1);
  for (let i = 0; i < n; i++) out.push(xs[Math.round(i * step)]);
  return out;
}

export interface Geometry {
  line: string;
  area: string;
  xs: number[];
  ys: number[];
  min: number;
  max: number;
  yOf: (v: number) => number;
}

export function geometry(values: number[], w: number, h: number, pad = 2, extra: number[] = []): Geometry {
  const all = [...values, ...extra].filter(Number.isFinite);
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (!all.length) { min = 0; max = 1; }
  if (max === min) { max += 1; min -= 1; }
  const yOf = (v: number) => pad + (1 - (v - min) / (max - min)) * (h - 2 * pad);
  const n = values.length;
  const xs = values.map((_, i) => (n === 1 ? w / 2 : (i / (n - 1)) * w));
  const ys = values.map(yOf);
  const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${ys[i].toFixed(1)}`).join('');
  const area = n ? `${line}L${xs[n - 1].toFixed(1)},${h}L${xs[0].toFixed(1)},${h}Z` : '';
  return { line, area, xs, ys, min, max, yOf };
}

/** Dokunulan x koordinatına en yakın nokta indeksi. */
export function nearestIndex(x: number, w: number, n: number): number {
  if (n <= 1 || w <= 0) return 0;
  return Math.max(0, Math.min(n - 1, Math.round((x / w) * (n - 1))));
}
