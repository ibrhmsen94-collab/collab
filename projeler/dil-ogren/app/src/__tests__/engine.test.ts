import { COURSE_ORDER, UNITS } from '../data/course';
import { LANGS } from '../data/languages';
import { check } from '../engine/answer';
import { buildLesson } from '../engine/exercises';
import { completeLesson, heartsNow, HEART_REFILL_MS, level, loseHeart, MAX_HEARTS, newProgress, settleStreak } from '../engine/game';
import { seeded } from '../engine/rng';
import { parseData } from '../storage';
import { dueIds, review } from '../engine/srs';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 2, 12).getTime();

describe('müfredat', () => {
  it('her ünitede her dil için benzersiz terimler', () => {
    for (const u of UNITS) for (const l of COURSE_ORDER) {
      const texts = u.concepts.map((c) => c.t[l].text);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
  it('latin olmayan dillerde okunuş var', () => {
    for (const l of LANGS.filter((x) => x.course && !x.latin)) for (const u of UNITS) for (const c of u.concepts) expect(c.t[l.code].rom).toBeTruthy();
  });
  it('dil kodları benzersiz ve sunucu listesiyle 35 dil', () => {
    expect(new Set(LANGS.map((l) => l.code)).size).toBe(35);
  });
});

describe('cevap kontrolü', () => {
  it('büyük/küçük harf ve noktalama önemsiz', () => expect(check('  hola! ', ['Hola'])).toBe('correct'));
  it('aksan eksikliği typo', () => expect(check('cafe', ['Café'])).toBe('typo'));
  it('Türkçe ı/i katlaması typo', () => expect(check('kirmizi', ['Kırmızı'])).toBe('typo'));
  it('tek harf hatası uzun kelimede typo', () => expect(check('Schwster', ['Schwester'])).toBe('typo'));
  it('kısa kelimede tek harf hatası yanlış', () => expect(check('tre', ['Tee'])).toBe('wrong'));
  it('okunuş kabul edilir', () => expect(check('privet', ['Привет', 'privet'])).toBe('correct'));
  it('boş yanlış', () => expect(check('  ', ['a'])).toBe('wrong'));
});

describe('ders oluşturma', () => {
  const input = (target: string, latin: boolean, seed = 1) => ({
    concepts: UNITS[0].concepts, pool: UNITS[1].concepts, target, ui: 'tr', latin, rng: seeded(seed),
  });
  it('10 alıştırma, 1 eşleştirme, seçeneklerde doğru cevap var ve tekrarsız', () => {
    const ex = buildLesson(input('es', true));
    expect(ex).toHaveLength(10);
    expect(ex.filter((e) => e.kind === 'match')).toHaveLength(1);
    for (const e of ex) if ('options' in e) {
      expect(e.options).toContain(e.answer);
      expect(new Set(e.options).size).toBe(e.options.length);
      expect(e.options.length).toBe(4);
    }
  });
  it('latin olmayan dilde yazma alıştırması yok', () => {
    expect(buildLesson(input('ja', false)).some((e) => e.kind === 'type')).toBe(false);
  });
  it('aynı tohum aynı ders', () => {
    expect(buildLesson(input('fr', true, 7))).toEqual(buildLesson(input('fr', true, 7)));
  });
  it('zayıf kelimeler önce gelir', () => {
    const ex = buildLesson({ ...input('de', true), focus: ['sorry'] });
    expect((ex[0] as { concept: string }).concept).toBe('sorry');
  });
  it('içerik yoksa (AI dili, çeviri gelmemiş) boş', () => {
    expect(buildLesson(input('nl', true))).toEqual([]);
  });
  it('AI çevirisiyle çalışır', () => {
    const ai = { nl: Object.fromEntries(UNITS[0].concepts.map((c) => [c.id, { text: `nl-${c.id}` }])) };
    expect(buildLesson({ ...input('nl', true), ai }).length).toBe(10);
  });
});

describe('aralıklı tekrar', () => {
  it('doğru cevap kutuyu artırır, yanlış düşürür', () => {
    let c = review(undefined, true, T0);
    expect(c.box).toBe(1);
    c = review(review(c, true, T0), true, T0);
    expect(c.box).toBe(3);
    c = review(c, false, T0);
    expect(c).toMatchObject({ box: 1, wrong: 1 });
  });
  it('vadesi gelenler zayıf önce', () => {
    const cards = { a: { box: 3, due: T0 - 1, seen: 3, wrong: 0 }, b: { box: 0, due: T0 - 1, seen: 1, wrong: 1 }, c: { box: 0, due: T0 + DAY, seen: 1, wrong: 0 } };
    expect(dueIds(cards, T0)).toEqual(['b', 'a']);
  });
});

describe('oyunlaştırma', () => {
  const res = { correct: 10, total: 10, mistakes: 0 };
  it('ilk ders seriyi başlatır, aynı gün ikinci ders artırmaz', () => {
    const a = completeLesson(newProgress(T0), res, T0);
    expect(a.progress.streak).toBe(1);
    expect(a.newBadges).toContain('first_lesson');
    expect(a.xp).toBe(20);
    const b = completeLesson(a.progress, res, T0 + 1000);
    expect(b.progress.streak).toBe(1);
    expect(b.streakUp).toBe(false);
  });
  it('ertesi gün seri artar, bir gün atlanınca sıfırlanır', () => {
    const a = completeLesson(newProgress(T0), res, T0).progress;
    expect(completeLesson(a, res, T0 + DAY).progress.streak).toBe(2);
    expect(settleStreak(a, T0 + 2 * DAY).streak).toBe(0);
    expect(completeLesson(a, res, T0 + 2 * DAY).progress.streak).toBe(1);
  });
  it('dondurucu kaçırılan günü kurtarır', () => {
    const a = { ...completeLesson(newProgress(T0), res, T0).progress, freezes: 1 };
    const s = settleStreak(a, T0 + 2 * DAY);
    expect(s).toMatchObject({ streak: 1, freezes: 0 });
    expect(completeLesson(a, res, T0 + 2 * DAY).progress.streak).toBe(2);
  });
  it('dondurucu "dün"ü takvim günü olarak hesaplar (yaz saati güvenli)', () => {
    const a = { ...completeLesson(newProgress(T0), res, T0).progress, freezes: 2 };
    const at = new Date(2026, 10, 4, 0, 30).getTime();
    expect(settleStreak(a, at).lastActiveDay).toBe('2026-11-03');
  });
  it('7 günlük seri dondurucu kazandırır', () => {
    let p = newProgress(T0);
    for (let d = 0; d < 7; d++) p = completeLesson(p, res, T0 + d * DAY).progress;
    expect(p).toMatchObject({ streak: 7, freezes: 1 });
    expect(p.badges).toContain('streak_7');
  });
  it('can kaybı ve zamanla dolma', () => {
    let p = newProgress(T0);
    p = loseHeart(loseHeart(p, T0), T0);
    expect(heartsNow(p, T0).hearts).toBe(MAX_HEARTS - 2);
    expect(heartsNow(p, T0 + HEART_REFILL_MS).hearts).toBe(MAX_HEARTS - 1);
    expect(heartsNow(p, T0 + 10 * HEART_REFILL_MS)).toMatchObject({ hearts: MAX_HEARTS, nextInMs: null });
    let z = newProgress(T0);
    for (let i = 0; i < 9; i++) z = loseHeart(z, T0);
    expect(z.hearts).toBe(0);
  });
  it('eski saatle hesaplamada can eksilmez (regresyon)', () => {
    const p = loseHeart(newProgress(T0), T0 + 20_000);
    expect(heartsNow(p, T0)).toMatchObject({ hearts: MAX_HEARTS - 1 });
    expect(heartsNow(p, T0).nextInMs!).toBeGreaterThan(HEART_REFILL_MS - 1);
  });
  it('seviye', () => {
    expect([level(0), level(49), level(50), level(200)]).toEqual([1, 1, 2, 3]);
  });
});

describe('yerel veri', () => {
  it('bozuk veri varsayılana düşer, hedef dil arayüz diliyle aynı olamaz', () => {
    expect(parseData('{bozuk', T0, 'tr').settings.onboarded).toBe(false);
    const d = parseData(JSON.stringify({ v: 1, settings: { ui: 'en', target: 'en', onboarded: true }, progress: { xp: -5, hearts: 99 } }), T0, 'tr');
    expect(d.settings).toMatchObject({ ui: 'en', target: 'es', onboarded: true });
    expect(d.progress).toMatchObject({ xp: 0, hearts: 5 });
  });
});
