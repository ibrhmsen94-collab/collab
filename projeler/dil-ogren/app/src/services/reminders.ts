/** Saf fonksiyon: önümüzdeki günler için hatırlatma zamanları (test edilebilir). */
export interface Reminder { at: number; kind: 'daily' | 'streak' }

export function planReminders(o: { now: number; hour: number; doneToday: boolean; streak: number; days?: number }): Reminder[] {
  const out: Reminder[] = [];
  const base = new Date(o.now);
  for (let d = 0; d < (o.days ?? 7); d++) {
    if (d === 0 && o.doneToday) continue;
    const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d);
    const daily = new Date(day.getFullYear(), day.getMonth(), day.getDate(), o.hour, 0).getTime();
    if (daily > o.now) out.push({ at: daily, kind: 'daily' });
    // Seri varsa akşam 21:00'de "seri tehlikede" (günlük hatırlatma 21'den sonra değilse)
    const evening = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21, 0).getTime();
    if (o.streak > 0 && o.hour < 21 && evening > o.now) out.push({ at: evening, kind: 'streak' });
  }
  return out;
}
