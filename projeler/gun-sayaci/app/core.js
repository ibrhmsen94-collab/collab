// Gün Sayacı — Schengen 90/180 ve vergi ikametgahı (183 gün) hesapları. Saf mantık.
export const SCHENGEN = new Set(['AT', 'BE', 'BG', 'CH', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK']);
export const COUNTRIES = ['AE', 'AT', 'AU', 'BE', 'BG', 'BR', 'CA', 'CH', 'CN', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EG', 'ES', 'FI', 'FR', 'GB', 'GE', 'GR', 'HK', 'HR', 'HU', 'ID', 'IE', 'IL', 'IN', 'IS', 'IT', 'JP', 'KR', 'LI', 'LT', 'LU', 'LV', 'MA', 'MC', 'ME', 'MT', 'MU', 'MV', 'MX', 'NL', 'NO', 'NZ', 'PL', 'PT', 'QA', 'RO', 'RS', 'SA', 'SC', 'SE', 'SG', 'SI', 'SK', 'TH', 'TR', 'UA', 'US', 'VN', 'ZA'];
const DAY = 86400000;

export const toDate = (s) => new Date(s + 'T00:00:00Z');
export const iso = (d) => d.toISOString().slice(0, 10);
export const addDays = (s, n) => iso(new Date(toDate(s).getTime() + n * DAY));
export const valid = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && s >= '1900-01-01' && !isNaN(toDate(s)) && iso(toDate(s)) === s;
export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

// Giriş ve çıkış günleri dahil; bitişi boş seyahat "devam ediyor" = bugüne kadar.
export function tripEnd(trip, today) { return trip.to && valid(trip.to) ? trip.to : today; }

/** Map<tarih, Set<ülke>> */
export function presence(trips, today, lo = '0000-01-01', hi = '9999-12-31') {
  const map = new Map();
  for (const tr of trips) {
    if (!valid(tr.from)) continue;
    const end = tripEnd(tr, today) < hi ? tripEnd(tr, today) : hi;
    const start = tr.from > lo ? tr.from : lo;
    if (end < start) continue;
    for (let d = start; d <= end; d = addDays(d, 1)) {
      if (!map.has(d)) map.set(d, new Set());
      map.get(d).add(tr.country);
    }
  }
  return map;
}

export function daysByCountry(trips, year, today) {
  const out = {};
  for (const [d, set] of presence(trips, today, `${year}-01-01`, `${year}-12-31`)) {
    for (const c of set) out[c] = (out[c] || 0) + 1;
  }
  return out;
}

const inSchengen = (set) => [...set].some((c) => SCHENGEN.has(c));
export function schengenDays(pres) {
  const s = new Set();
  for (const [d, set] of pres) if (inSchengen(set)) s.add(d);
  return s;
}
/** ref gününü bitiş alan 180 günlük pencerede Schengen'de geçen gün sayısı */
export function usedOn(days, ref) {
  let n = 0;
  for (let i = 0; i < 180; i++) if (days.has(addDays(ref, -i))) n++;
  return n;
}
export function schengenStatus(trips, today) {
  const used = usedOn(schengenDays(presence(trips, today, addDays(today, -179), today)), today);
  return { used, remaining: Math.max(0, 90 - used), overstay: used > 90 };
}
/** entry tarihinde girilirse kesintisiz kalınabilecek son gün (null = giriş günü bile aşar) */
export function maxStayUntil(trips, entry, today) {
  const days = schengenDays(presence(trips, today, addDays(entry < today ? entry : today, -180), addDays(entry > today ? entry : today, 181)));
  let last = null;
  for (let k = 0; k < 181; k++) {
    const d = addDays(entry, k);
    days.add(d);
    if (usedOn(days, d) > 90) break;
    last = d;
  }
  return last;
}
/** Kullanım bir gün azalıyor mu? İleride ilk kez "kalan > 0" olacağı gün (şu an 0 ise) */
export function nextFreeDay(trips, today) {
  const days = schengenDays(presence(trips, today, addDays(today, -180), today));
  for (let k = 1; k <= 180; k++) {
    const d = addDays(today, k);
    if (usedOn(days, d) < 90) return d;
  }
  return null;
}

export function residencyAlerts(byCountry, warnAt = 150, limit = 183) {
  return Object.entries(byCountry)
    .filter(([, n]) => n >= warnAt)
    .map(([c, n]) => ({ country: c, days: n, level: n >= limit ? 'over' : 'near', left: Math.max(0, limit - n) }))
    .sort((a, b) => b.days - a.days);
}

/** "Bugün buradayım": aynı ülkedeki devam eden/dün-bugün biten seyahati sürdürür, yoksa yeni açar.
 *  Başka ülkelerde devam eden seyahatler bugün (çıkış günü) kapatılır. */
export function checkIn(trips, country, today, idGen) {
  const yesterday = addDays(today, -1);
  let found = false;
  const out = trips.map((t) => {
    if (!valid(t.from) || t.from > today) return t;
    if (t.country === country && !found && (!t.to || t.to === today || t.to === yesterday)) {
      found = true;
      return t.to ? { ...t, to: today } : t;
    }
    if (t.country !== country && !t.to) return { ...t, to: today };
    return t;
  });
  return found ? out : [...out, { id: idGen(), country, from: today, to: today }];
}
