/* Ses Atölyesi — tarayıcıda çalışan müzik üretim stüdyosu (Tone.js). */
'use strict';
const $ = (s) => document.querySelector(s);
const T = Tone.getTransport();
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALES = {
  major: { ad: 'Majör', s: [0, 2, 4, 5, 7, 9, 11] },
  minor: { ad: 'Minör', s: [0, 2, 3, 5, 7, 8, 10] },
  harmonic: { ad: 'Armonik minör (Doğu)', s: [0, 2, 3, 5, 7, 8, 11] },
  hicaz: { ad: 'Hicaz', s: [0, 1, 4, 5, 7, 8, 10] },
  dorian: { ad: 'Dorian', s: [0, 2, 3, 5, 7, 9, 10] },
  mixolydian: { ad: 'Miksolidyen', s: [0, 2, 4, 5, 7, 9, 10] },
};
const PROGS = ['1-5-6-4', '6-4-1-5', '1-6-4-5', '2-5-1-6', '1-4-5-4', '1-7-6-7', '1-6-3-7', '1-4-6-5', '1-1-4-5', '6-5-4-5'];
const CHORD_INST = { piano: 'Piyano', rhodes: 'Elektrik piyano', pad: 'Pad (synth)', pluck: 'Pluck', guitar: 'Distorsiyon gitar', strings: 'Yaylılar', organ: 'Org' };
const CHORD_STYLE = { sustain: 'Uzun tut', stabs: 'Vuruş (stab)', arp: 'Arpej', offbeat: 'Ters vuruş', ballad: 'Balad (kırık)' };
const BASS_INST = { sub: 'Sub bas', synth: 'Synth bas', b808: '808', pluck: 'Pluck bas', none: 'Kapalı' };
const VOICES = { female: 'Kadın vokal (sentez)', male: 'Erkek vokal (sentez)', lead: 'Lead synth (melodi)', off: 'Kapalı' };

const GENRES = {
  pop: { ad: 'Pop', bpm: 112, scale: 'major', prog: '1-5-6-4', swing: 0, chord: 'piano', style: 'stabs', bass: 'synth', rev: 30,
    d: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', clap: '............x...' } },
  lofi: { ad: 'Lo-fi', bpm: 78, scale: 'major', prog: '2-5-1-6', swing: 35, chord: 'rhodes', style: 'sustain', bass: 'sub', rev: 40,
    d: { kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xo', clap: '................' } },
  trap: { ad: 'Trap', bpm: 140, scale: 'minor', prog: '1-6-3-7', swing: 0, chord: 'pad', style: 'sustain', bass: 'b808', rev: 25,
    d: { kick: 'x......x..x.....', snare: '........x.......', hat: 'xxxxx.xxxxx.xxxx', clap: '........x.......' } },
  phonk: { ad: 'Phonk', bpm: 140, scale: 'minor', prog: '1-6-7-1', swing: 10, chord: 'pluck', style: 'offbeat', bass: 'b808', rev: 20,
    d: { kick: 'x..x..x...x.x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', clap: '....x.......x...' } },
  synthwave: { ad: 'Synthwave', bpm: 100, scale: 'minor', prog: '1-6-3-7', swing: 0, chord: 'pad', style: 'sustain', bass: 'synth', rev: 45,
    d: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', clap: '................' } },
  house: { ad: 'House', bpm: 122, scale: 'minor', prog: '1-4-6-5', swing: 10, chord: 'piano', style: 'offbeat', bass: 'synth', rev: 30,
    d: { kick: 'x...x...x...x...', snare: '................', hat: '..x...x...x...x.', clap: '....x.......x...' } },
  rock: { ad: 'Rock', bpm: 128, scale: 'minor', prog: '1-7-6-7', swing: 0, chord: 'guitar', style: 'stabs', bass: 'synth', rev: 20,
    d: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', clap: '................' } },
  rnb: { ad: 'R&B / Slow', bpm: 70, scale: 'minor', prog: '1-6-4-5', swing: 20, chord: 'rhodes', style: 'ballad', bass: 'sub', rev: 40,
    d: { kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.x.', clap: '................' } },
  folk: { ad: 'Anadolu Folk', bpm: 84, scale: 'harmonic', prog: '1-4-5-1', swing: 0, chord: 'pluck', style: 'arp', bass: 'pluck', rev: 35,
    d: { kick: 'x.......x.x.....', snare: '....x.......x...', hat: '................', clap: '..x.......x.....' } },
  arabesk: { ad: 'Hicaz / Arabesk', bpm: 96, scale: 'hicaz', prog: '1-7-6-1', swing: 0, chord: 'strings', style: 'sustain', bass: 'sub', rev: 45,
    d: { kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', clap: '................' } },
  ambient: { ad: 'Ambient', bpm: 90, scale: 'major', prog: '1-4-6-5', swing: 0, chord: 'pad', style: 'sustain', bass: 'sub', rev: 70,
    d: { kick: 'x...............', snare: '................', hat: '................', clap: '................' } },
  cinematic: { ad: 'Sinematik', bpm: 120, scale: 'minor', prog: '1-6-3-7', swing: 0, chord: 'strings', style: 'arp', bass: 'synth', rev: 55,
    d: { kick: 'x.....x.x.......', snare: '....x.......x...', hat: '................', clap: '............x...' } },
};
const DRUMS = ['kick', 'snare', 'hat', 'clap'];
const DRUM_AD = { kick: 'Kick', snare: 'Snare', hat: 'Hi-hat', clap: 'Clap' };

const DEMO_LYRICS = `[Intro]

[Verse]
Şehrin ışıkları sönerken
Ben hâlâ seni düşünürken
Rüzgâr fısıldar adını
Gece yolu bekler beni

[Chorus]
Gece yolu, sonsuz yolu
Sensiz geçmez bu gece
Yıldızlar bizim için yanar
Gel benimle, gel bu gece

[Verse]
Aynı sokaklar, aynı ay
Zaman akar ama sen yoksun
Bir telefon, bir mesaj
Belki bu gece sen de uyanıksın

[Chorus]
Gece yolu, sonsuz yolu
Sensiz geçmez bu gece
Yıldızlar bizim için yanar
Gel benimle, gel bu gece

[Outro]`;

function defaultState() {
  const g = GENRES.pop;
  return { v: 1, title: 'Yeni Şarkı', genre: 'pop', key: 9, scale: 'minor', bpm: g.bpm, transpose: 0, swing: g.swing, prog: g.prog,
    chord: g.chord, style: g.style, bass: g.bass, voice: 'female', seed: 7, lyrics: DEMO_LYRICS, drums: { ...g.d },
    mix: { drums: 0, bass: -2, chords: -6, vocal: -1 }, mute: {}, reverb: g.rev, delay: 15 };
}
function sanitize(o) {
  const d = defaultState(); const x = { ...d, ...(o && typeof o === 'object' ? o : {}), v: 1 };
  const num = (v, lo, hi, def) => { v = Math.round(+v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; };
  const pick = (v, obj, def) => (Object.prototype.hasOwnProperty.call(obj, v) ? v : def);
  x.title = String(x.title ?? d.title).slice(0, 80); x.lyrics = String(x.lyrics ?? '').slice(0, 8000);
  x.genre = pick(x.genre, GENRES, d.genre); x.scale = pick(x.scale, SCALES, d.scale); x.chord = pick(x.chord, CHORD_INST, d.chord);
  x.style = pick(x.style, CHORD_STYLE, d.style); x.bass = pick(x.bass, BASS_INST, d.bass); x.voice = pick(x.voice, VOICES, d.voice);
  x.key = num(x.key, 0, 11, d.key); x.bpm = num(x.bpm, 50, 180, d.bpm); x.transpose = num(x.transpose, -12, 12, 0);
  x.swing = num(x.swing, 0, 60, 0); x.seed = num(x.seed, 0, 99999, 7); x.reverb = num(x.reverb, 0, 100, d.reverb); x.delay = num(x.delay, 0, 100, d.delay);
  x.prog = /^[1-7](-[1-7]){1,15}$/.test(String(x.prog)) ? String(x.prog) : d.prog;
  const dr = x.drums && typeof x.drums === 'object' ? x.drums : {}; x.drums = {};
  for (const k of DRUMS) x.drums[k] = typeof dr[k] === 'string' && /^[.xo]{16}$/.test(dr[k]) ? dr[k] : d.drums[k] || '.'.repeat(16);
  const mx = x.mix && typeof x.mix === 'object' ? x.mix : {}; x.mix = {}; x.mute = x.mute && typeof x.mute === 'object' ? x.mute : {};
  for (const k of Object.keys(d.mix)) { x.mix[k] = num(mx[k], -30, 6, d.mix[k]); x.mute[k] = !!x.mute[k]; }
  return x;
}
let S = loadLast() || defaultState();

/* ---------- yardımcılar ---------- */
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2200); }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash(str) { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }
function loadLast() { try { const j = JSON.parse(localStorage.getItem('sa-last')); return j && j.v === 1 ? sanitize(j) : null; } catch { return null; } }
function persist() { try { localStorage.setItem('sa-last', JSON.stringify(S)); } catch { /* depolama kapalı olabilir */ } }
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

/* ---------- hece & ünlü çözümleme ---------- */
const VOWELS = 'aeıioöuüâîûAEIİOÖUÜÂÎÛ';
const EN_DIPH = /^(ea|ee|ou|oo|ai|ay|oa|ie|ei|au|ue|oi|oy|ey)$/i;
function syllables(word) {
  const w = word.replace(/[^\p{L}']/gu, '');
  if (!w) return [];
  const idx = [];
  const isV = (i) => { const c = w[i]; if (!c) return false; if (/y/i.test(c)) return !isV(i + 1) && i > 0 && !'aeiou'.includes(w[i - 1].toLowerCase()); return VOWELS.includes(c); };
  for (let i = 0; i < w.length; i++) if (isV(i) && !(i > 0 && EN_DIPH.test(w[i - 1] + w[i]))) idx.push(i);
  if (idx.length <= 1) return [w];
  const out = []; let start = 0;
  for (let k = 0; k < idx.length - 1; k++) {
    const cons = idx[k + 1] - idx[k] - 1;
    const cut = cons === 0 ? idx[k] + 1 : idx[k + 1] - 1;
    out.push(w.slice(start, cut)); start = cut;
  }
  out.push(w.slice(start));
  return out;
}
function lineSyllables(line) {
  const res = [];
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const sy = syllables(word);
    sy.forEach((s, i) => res.push({ t: s, end: i === sy.length - 1 }));
  }
  return res;
}
const FORMANTS = { a: [800, 1250, 2700], e: [530, 1850, 2550], i: [300, 2250, 3000], 'ı': [420, 1500, 2450], o: [520, 900, 2500],
  'ö': [450, 1500, 2350], u: [350, 800, 2400], 'ü': [310, 1700, 2250], y: [300, 2200, 2950] };
function vowelOf(s) {
  const n = s.toLocaleLowerCase('tr').normalize('NFC').replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u');
  for (const c of n) if (FORMANTS[c]) return c;
  return 'a';
}

/* ---------- düzenleme (arrangement) ---------- */
function parseLyrics(text) {
  const secs = []; let cur = null;
  for (const raw of text.split('\n')) {
    const l = raw.trim();
    const m = l.match(/^\[(.+?)\]$/);
    if (m) { cur = { name: m[1].replace(/\s*-.*$/, '').trim(), lines: [] }; secs.push(cur); continue; }
    if (!l) continue;
    if (!cur) { cur = { name: 'Verse', lines: [] }; secs.push(cur); }
    cur.lines.push(l);
  }
  return secs.length ? secs : [{ name: 'Instrumental', lines: [] }];
}
const SEC_COLOR = (n) => { const k = n.toLowerCase(); return k.includes('chorus') || k.includes('nakarat') ? '#f472b6' : k.includes('verse') || k.includes('kıta') ? '#8b5cf6' : k.includes('bridge') ? '#f59e0b' : '#22d3ee'; };

function build() {
  const sc = SCALES[S.scale].s;
  const prog = S.prog.split('-').map((x) => Math.max(1, Math.min(7, +x || 1)) - 1);
  const root = S.key + S.transpose;
  const deg2midi = (deg, oct) => 12 * (oct + 1) + root + sc[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
  const chordDegs = (d) => [d, d + 2, d + 4];
  const secs = parseLyrics(S.lyrics);
  const ev = []; const segs = []; const lines = [];
  let bar = 0;
  const vocalOct = S.voice === 'male' ? 3 : 4;
  for (const sec of secs) {
    const startBar = bar;
    const isChorus = /chorus|nakarat|hook/i.test(sec.name);
    const nBars = sec.lines.length ? sec.lines.length * 2 : (/outro/i.test(sec.name) ? 4 : /intro/i.test(sec.name) ? 4 : 8);
    sec.lines.forEach((line, li) => {
      const sy = lineSyllables(line);
      const lineBar = bar + li * 2;
      const r = rng(hash(`${S.seed}|${sec.name}|${li}|${sy.length}`));
      const n = Math.min(sy.length, 32);
      const step = n <= 6 ? 4 : n <= 12 ? 2 : n <= 16 ? 2 : 1;
      const begin = n * step <= 24 && r() < 0.5 ? 2 : 0;
      let deg = (isChorus ? 4 : 2) + (r() < 0.5 ? 0 : 2);
      const notes = [];
      for (let k = 0; k < n; k++) {
        const pos = begin + k * step;
        const b = lineBar + Math.floor(pos / 16);
        const chord = prog[b % prog.length];
        const ct = chordDegs(chord).map((x) => x % 7);
        const mv = r(); deg += mv < 0.35 ? 0 : mv < 0.6 ? 1 : mv < 0.85 ? -1 : (r() < 0.5 ? 2 : -2);
        if (k === 0 || k === n - 1 || sy[k].end && r() < 0.5) { // güçlü yerlerde akor tonuna çek
          let best = deg, bd = 99;
          for (let d = deg - 3; d <= deg + 3; d++) { if (ct.includes(((d % 7) + 7) % 7) && Math.abs(d - deg) < bd) { bd = Math.abs(d - deg); best = d; } }
          deg = best;
        }
        deg = Math.max(isChorus ? 1 : -1, Math.min(isChorus ? 9 : 7, deg));
        const dur = k === n - 1 ? Math.max(step, 28 - pos) : step;
        notes.push({ pos, dur, midi: deg2midi(deg, vocalOct), syl: sy[k] });
      }
      lines.push({ bar: lineBar, text: line, sy, sec: sec.name });
      notes.forEach((nt, k) => ev.push({ type: 'voc', t: lineBar * 16 + nt.pos, dur: nt.dur, midi: nt.midi, syl: nt.syl.t, li: lines.length - 1, k }));
    });
    for (let b = bar; b < bar + nBars; b++) {
      const d = prog[b % prog.length];
      const cm = chordDegs(d).map((x) => deg2midi(x, 3));
      const intensity = isChorus ? 1 : /intro|outro/i.test(sec.name) ? 0.5 : 0.8;
      ev.push({ type: 'chord', t: b * 16, notes: cm, intensity });
      ev.push({ type: 'bass', t: b * 16, midi: deg2midi(d, 1) + (deg2midi(d, 1) < 33 ? 12 : 0) });
      ev.push({ type: 'drum', t: b * 16, fill: b === bar + nBars - 1 });
    }
    segs.push({ name: sec.name, start: startBar, bars: nBars });
    bar += nBars;
  }
  return { ev, segs, lines, bars: bar };
}

/* ---------- ses motoru ---------- */
let E = null;
function makeEngine() {
  const master = new Tone.Compressor({ threshold: -18, ratio: 3, attack: 0.01, release: 0.2 });
  const limiter = new Tone.Limiter(-1);
  master.chain(limiter, Tone.getDestination());
  const reverb = new Tone.Reverb({ decay: 3.2, wet: 1 }); const revSend = new Tone.Gain(S.reverb / 100);
  const delay = new Tone.FeedbackDelay('8n.', 0.32); const dlySend = new Tone.Gain(S.delay / 100);
  revSend.connect(reverb); dlySend.connect(delay); reverb.connect(master); delay.connect(master);
  const ch = {};
  for (const k of ['drums', 'bass', 'chords', 'vocal']) {
    ch[k] = new Tone.Channel({ volume: S.mix[k] ?? 0, mute: !!S.mute[k] }).connect(master);
  }
  ch.chords.connect(revSend); ch.vocal.connect(revSend); ch.vocal.connect(dlySend); ch.drums.connect(revSend);
  // davullar
  const kick = new Tone.MembraneSynth({ pitchDecay: 0.045, octaves: 7, envelope: { attack: 0.001, decay: 0.42, sustain: 0 } }).connect(ch.drums);
  const snF = new Tone.Filter(1400, 'highpass').connect(ch.drums);
  const snare = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.17, sustain: 0 } }).connect(snF);
  const snBody = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 2, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: -10 }).connect(ch.drums);
  const hatF = new Tone.Filter(7500, 'highpass').connect(ch.drums);
  const hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.035, sustain: 0 }, volume: -12 }).connect(hatF);
  const ohat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.28, sustain: 0 }, volume: -15 }).connect(hatF);
  const clF = new Tone.Filter({ frequency: 1600, type: 'bandpass', Q: 1.2 }).connect(ch.drums);
  const clap = new Tone.NoiseSynth({ noise: { type: 'pink' }, envelope: { attack: 0.002, decay: 0.14, sustain: 0 }, volume: -2 }).connect(clF);
  E = { master, limiter, reverb, revSend, delay, dlySend, ch, kick, snare, snBody, hat, ohat, clap, snF, hatF, clF };
  makeChord(); makeBass(); makeVoice();
}
function disposeKeys(keys) { for (const k of keys) { if (E[k]) { E[k].dispose(); E[k] = null; } } }
function makeChord() {
  disposeKeys(['chordSyn', 'chordFx']);
  const P = (V, o) => new Tone.PolySynth(V, o);
  let syn, fx = null;
  switch (S.chord) {
    case 'rhodes': syn = P(Tone.FMSynth, { harmonicity: 3, modulationIndex: 1.6, oscillator: { type: 'sine' }, modulation: { type: 'sine' }, envelope: { attack: 0.005, decay: 1.4, sustain: 0.25, release: 1.2 }, modulationEnvelope: { attack: 0.002, decay: 0.4, sustain: 0.1, release: 0.5 } }); fx = new Tone.Tremolo(4, 0.25).start(); break;
    case 'pad': syn = P(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 28 }, envelope: { attack: 0.45, decay: 0.3, sustain: 0.8, release: 1.8 } }); fx = new Tone.Filter(1700, 'lowpass'); break;
    case 'pluck': syn = P(Tone.Synth, { oscillator: { type: 'triangle8' }, envelope: { attack: 0.002, decay: 0.35, sustain: 0.05, release: 0.4 } }); break;
    case 'guitar': syn = P(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 2, spread: 12 }, envelope: { attack: 0.005, decay: 0.3, sustain: 0.6, release: 0.3 } }); fx = new Tone.Distortion(0.7); break;
    case 'strings': syn = P(Tone.Synth, { oscillator: { type: 'fatsawtooth', count: 4, spread: 18 }, envelope: { attack: 0.35, decay: 0.2, sustain: 0.9, release: 1.5 } }); fx = new Tone.Filter(2600, 'lowpass'); break;
    case 'organ': syn = P(Tone.Synth, { oscillator: { type: 'custom', partials: [1, 0.6, 0.4, 0, 0.25, 0, 0, 0.15] }, envelope: { attack: 0.01, decay: 0.1, sustain: 0.9, release: 0.15 } }); fx = new Tone.Chorus(3, 2.5, 0.4).start(); break;
    default: syn = P(Tone.Synth, { oscillator: { type: 'fmtriangle', modulationType: 'sine', harmonicity: 2 }, envelope: { attack: 0.003, decay: 0.9, sustain: 0.15, release: 1.1 } });
  }
  syn.maxPolyphony = 24; syn.volume.value = -8;
  if (fx) { syn.connect(fx); fx.connect(E.ch.chords); } else syn.connect(E.ch.chords);
  E.chordSyn = syn; E.chordFx = fx;
}
function makeBass() {
  disposeKeys(['bassSyn', 'bassFx']);
  if (S.bass === 'none') return;
  let syn, fx = null;
  if (S.bass === 'b808') { syn = new Tone.MonoSynth({ oscillator: { type: 'sine' }, envelope: { attack: 0.005, decay: 1.2, sustain: 0.5, release: 0.6 }, filter: { Q: 0, type: 'lowpass' }, filterEnvelope: { baseFrequency: 600, octaves: 0 }, portamento: 0.04 }); fx = new Tone.Distortion(0.35); }
  else if (S.bass === 'synth') syn = new Tone.MonoSynth({ oscillator: { type: 'sawtooth' }, envelope: { attack: 0.005, decay: 0.25, sustain: 0.5, release: 0.2 }, filterEnvelope: { attack: 0.002, decay: 0.2, sustain: 0.3, baseFrequency: 120, octaves: 3.2 } });
  else if (S.bass === 'pluck') syn = new Tone.MonoSynth({ oscillator: { type: 'square' }, envelope: { attack: 0.003, decay: 0.3, sustain: 0.1, release: 0.2 }, filterEnvelope: { attack: 0.002, decay: 0.15, sustain: 0.1, baseFrequency: 200, octaves: 2.5 } });
  else syn = new Tone.MonoSynth({ oscillator: { type: 'sine' }, envelope: { attack: 0.01, decay: 0.3, sustain: 0.8, release: 0.3 }, filterEnvelope: { baseFrequency: 400, octaves: 0 } });
  syn.volume.value = -4;
  if (fx) { syn.connect(fx); fx.connect(E.ch.bass); } else syn.connect(E.ch.bass);
  E.bassSyn = syn; E.bassFx = fx;
}
function makeVoice() {
  disposeKeys(['vSrc', 'vVib', 'vF1', 'vF2', 'vF3', 'vG1', 'vG2', 'vG3', 'vCons', 'vConsF', 'vLead']);
  if (S.voice === 'off') return;
  if (S.voice === 'lead') {
    E.vLead = new Tone.MonoSynth({ oscillator: { type: 'fatsquare', count: 2, spread: 10 }, envelope: { attack: 0.01, decay: 0.2, sustain: 0.7, release: 0.25 }, filterEnvelope: { baseFrequency: 900, octaves: 2.5, attack: 0.01, decay: 0.3, sustain: 0.5 }, portamento: 0.02, volume: -10 }).connect(E.ch.vocal);
    return;
  }
  E.vSrc = new Tone.MonoSynth({ oscillator: { type: 'fatsawtooth', count: 2, spread: 8 }, envelope: { attack: 0.05, decay: 0.1, sustain: 0.9, release: 0.18 }, filter: { type: 'lowpass', Q: 0 }, filterEnvelope: { baseFrequency: 5000, octaves: 0 }, portamento: 0.035, volume: -2 });
  E.vVib = new Tone.Vibrato(5.2, 0.12);
  E.vSrc.connect(E.vVib);
  const gains = [1, 0.55, 0.3];
  for (let i = 1; i <= 3; i++) {
    E['vF' + i] = new Tone.Filter({ type: 'bandpass', frequency: FORMANTS.a[i - 1], Q: [7, 9, 11][i - 1] });
    E['vG' + i] = new Tone.Gain(gains[i - 1] * 3.2);
    E.vVib.connect(E['vF' + i]); E['vF' + i].connect(E['vG' + i]); E['vG' + i].connect(E.ch.vocal);
  }
  E.vConsF = new Tone.Filter(3200, 'highpass').connect(E.ch.vocal);
  E.vCons = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.002, decay: 0.05, sustain: 0 }, volume: -14 }).connect(E.vConsF);
}

/* ---------- zamanlama ---------- */
let ARR = null; let schedIds = [];
const tPos = (s16) => `${Math.floor(s16 / 16)}:${Math.floor((s16 % 16) / 4)}:${s16 % 4}`;
const s16sec = () => 60 / T.bpm.value / 4;
function schedule() {
  schedIds.forEach((id) => T.clear(id)); schedIds = [];
  ARR = build();
  const kRng = rng(S.seed);
  for (const e of ARR.ev) {
    if (e.type === 'drum') {
      for (let st = 0; st < 16; st++) {
        for (const d of DRUMS) {
          let c = S.drums[d][st];
          if (e.fill && st >= 12 && d === 'snare' && kRng() < 0.6) c = 'x';
          if (c === 'x' || c === 'o') schedIds.push(T.schedule((time) => hitDrum(d, c, time), tPos(e.t + st)));
        }
      }
      schedIds.push(T.schedule((time) => Tone.getDraw().schedule(() => stepUi(), time), tPos(e.t)));
    } else if (e.type === 'chord') {
      schedIds.push(T.schedule((time) => playChord(e, time), tPos(e.t)));
    } else if (e.type === 'bass') {
      schedIds.push(T.schedule((time) => playBass(e, time), tPos(e.t)));
    } else if (e.type === 'voc') {
      schedIds.push(T.schedule((time) => playVoc(e, time), tPos(e.t)));
    }
  }
  T.loop = true; T.loopStart = 0; T.loopEnd = `${Math.max(1, ARR.bars)}:0:0`;
  T.swing = S.swing / 100; T.swingSubdivision = '16n';
  renderTimeline();
}
function hitDrum(d, c, time) {
  if (d === 'kick') E.kick.triggerAttackRelease('C1', '8n', time);
  else if (d === 'snare') { E.snare.triggerAttackRelease('16n', time); E.snBody.triggerAttackRelease('G2', '16n', time); }
  else if (d === 'hat') (c === 'o' ? E.ohat : E.hat).triggerAttackRelease('16n', time);
  else if (d === 'clap') { E.clap.triggerAttackRelease('16n', time); }
}
function playChord(e, time) {
  if (!E.chordSyn) return;
  const notes = e.notes.map((m) => Tone.Frequency(m, 'midi').toFrequency());
  const st = s16sec(); const vel = 0.55 + 0.35 * e.intensity;
  switch (S.style) {
    case 'stabs': [0, 6, 8, 14].forEach((p) => E.chordSyn.triggerAttackRelease(notes, st * 2, time + p * st, vel)); break;
    case 'offbeat': [2, 6, 10, 14].forEach((p) => E.chordSyn.triggerAttackRelease(notes, st * 1.5, time + p * st, vel)); break;
    case 'arp': { const seq = [0, 1, 2, 1, 0, 1, 2, 1].map((i) => notes[i]);
      seq.concat(seq).forEach((f, i) => E.chordSyn.triggerAttackRelease(f * (i % 8 >= 4 ? 2 : 1), st * 2, time + i * st, vel * 0.8)); break; }
    case 'ballad': E.chordSyn.triggerAttackRelease([notes[0]], st * 16, time, vel); E.chordSyn.triggerAttackRelease(notes.slice(1), st * 14, time + st * 2, vel * 0.8); E.chordSyn.triggerAttackRelease([notes[0] * 2], st * 8, time + st * 8, vel * 0.6); break;
    default: E.chordSyn.triggerAttackRelease(notes, st * 15.5, time, vel);
  }
}
function playBass(e, time) {
  if (!E.bassSyn) return;
  const f = Tone.Frequency(e.midi, 'midi').toFrequency(); const st = s16sec();
  if (S.bass === 'b808') { for (let i = 0; i < 16; i++) if (S.drums.kick[i] === 'x') E.bassSyn.triggerAttackRelease(f, st * 3.5, time + i * st); return; }
  const pat = S.genre === 'house' || S.genre === 'synthwave' ? [2, 6, 10, 14] : S.genre === 'rock' || S.genre === 'pop' ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 6, 8];
  const len = pat.length >= 8 ? 1.6 : pat.length >= 4 ? 1.8 : 5;
  pat.forEach((p) => E.bassSyn.triggerAttackRelease(f, st * len, time + p * st, 0.9));
}
function playVoc(e, time) {
  const st = s16sec(); const dur = Math.max(0.08, e.dur * st * 0.92); const f = midiHz(e.midi);
  if (E.vLead) { E.vLead.triggerAttackRelease(f, dur, time); }
  else if (E.vSrc) {
    const k = S.voice === 'male' ? 0.86 : 1.06; const fm = FORMANTS[vowelOf(e.syl)];
    for (let i = 1; i <= 3; i++) E['vF' + i].frequency.linearRampTo(fm[i - 1] * k, 0.04, time);
    if (/^[sşçzcjfhktpg]/i.test(e.syl)) E.vCons.triggerAttackRelease(0.04, time);
    E.vSrc.triggerAttackRelease(f, dur, time + (/^[sşçzcjfhktpg]/i.test(e.syl) ? 0.025 : 0));
  }
  Tone.getDraw().schedule(() => karaoke(e.li, e.k), time);
}

/* ---------- arayüz ---------- */
function fillSelect(sel, obj, val) { sel.innerHTML = Object.entries(obj).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join(''); sel.value = val; }
function renderControls() {
  $('#title').value = S.title;
  $('#genres').innerHTML = Object.entries(GENRES).map(([k, g]) => `<button class="chip ${k === S.genre ? 'on' : ''}" data-g="${k}">${g.ad}</button>`).join('');
  fillSelect($('#key'), Object.fromEntries(NOTES.map((n, i) => [i, n])), S.key);
  fillSelect($('#scale'), Object.fromEntries(Object.entries(SCALES).map(([k, v]) => [k, v.ad])), S.scale);
  const progs = PROGS.includes(S.prog) ? PROGS : [S.prog, ...PROGS];
  fillSelect($('#prog'), Object.fromEntries(progs.map((p) => [p, p.split('-').map((d) => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][d - 1]).join(' – ')])), S.prog);
  fillSelect($('#chordInst'), CHORD_INST, S.chord); fillSelect($('#chordStyle'), CHORD_STYLE, S.style);
  fillSelect($('#bassInst'), BASS_INST, S.bass); fillSelect($('#voice'), VOICES, S.voice);
  $('#bpm').value = S.bpm; $('#transpose').value = S.transpose; $('#swing').value = S.swing;
  $('#reverb').value = S.reverb; $('#delay').value = S.delay; $('#lyricsIn').value = S.lyrics;
  labels(); renderSeq(); renderMixer(); lyricStats();
}
function labels() {
  $('#bpmV').textContent = S.bpm + ' BPM'; $('#bpmLcd').textContent = S.bpm + ' BPM';
  $('#trV').textContent = (S.transpose > 0 ? '+' : '') + S.transpose; $('#swV').textContent = S.swing + '%';
  $('#revV').textContent = S.reverb + '%'; $('#dlyV').textContent = S.delay + '%'; $('#seedV').textContent = 'Melodi #' + S.seed;
}
function renderTimeline() {
  if (!ARR) return;
  $('#timeline').innerHTML = ARR.segs.map((s, i) => `<div class="seg" data-i="${i}" style="--c:${SEC_COLOR(s.name)};min-width:${Math.max(56, s.bars * 9)}px">${esc(s.name)}<br><small>${s.bars} ölçü</small></div>`).join('');
  const sec = Math.round(ARR.bars * 4 * 60 / S.bpm);
  $('#timeline').title = `Toplam ${ARR.bars} ölçü ≈ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
function karaoke(li, k) {
  const L = ARR && ARR.lines[li]; if (!L) return;
  const box = $('#karaoke');
  if (box.dataset.li !== String(li)) {
    box.dataset.li = li;
    const next = ARR.lines[li + 1];
    box.innerHTML = L.sy.map((s, i) => `<span class="s" data-k="${i}">${esc(s.t)}</span>${s.end ? ' ' : ''}`).join('') + (next ? `<small>${esc(next.text)}</small>` : '');
  }
  box.querySelectorAll('.s').forEach((el) => el.classList.toggle('on', +el.dataset.k <= k));
}
function stepUi() {
  const p = T.position.split(':'); $('#pos').textContent = `${+p[0] + 1}.${+p[1] + 1}`;
  const bar = +p[0];
  document.querySelectorAll('.seg').forEach((el) => { const s = ARR.segs[+el.dataset.i]; el.classList.toggle('now', bar >= s.start && bar < s.start + s.bars); });
}
let seqTimer = null;
function seqAnim() {
  if (T.state !== 'started') { document.querySelectorAll('.cell.play').forEach((c) => c.classList.remove('play')); return; }
  const ticks = T.ticks % (T.PPQ * 4); const step = Math.floor(ticks / (T.PPQ / 4));
  document.querySelectorAll('.cell').forEach((c) => c.classList.toggle('play', +c.dataset.s === step));
  const p = T.position.split(':'); $('#pos').textContent = `${+p[0] + 1}.${+p[1] + 1}`;
  seqTimer = requestAnimationFrame(seqAnim);
}
function renderSeq() {
  let h = '';
  for (const d of DRUMS) {
    h += `<div class="lbl">${DRUM_AD[d]}</div>`;
    for (let i = 0; i < 16; i++) { const c = S.drums[d][i]; h += `<button class="cell ${c === 'x' ? 'x' : c === 'o' ? 'o' : ''} ${i % 4 === 0 ? 'q' : ''}" data-d="${d}" data-s="${i}" aria-label="${DRUM_AD[d]} adım ${i + 1}"></button>`; }
  }
  $('#seq').innerHTML = h;
}
function renderMixer() {
  const ad = { drums: 'Davul', bass: 'Bas', chords: 'Akor', vocal: 'Vokal / Melodi' };
  $('#mixer').innerHTML = Object.keys(ad).map((k) => `<div class="ch"><b>${ad[k]}</b><span class="hint" id="mv-${k}">${S.mix[k]} dB</span>
    <input type="range" min="-30" max="6" value="${S.mix[k]}" data-mix="${k}" aria-label="${ad[k]} seviyesi">
    <div class="row"><button class="btn ${S.mute[k] ? 'on' : ''}" data-mute="${k}">Sessiz</button></div></div>`).join('');
}
function lyricStats() {
  const secs = parseLyrics($('#lyricsIn').value);
  const nl = secs.reduce((a, s) => a + s.lines.length, 0);
  const ns = secs.reduce((a, s) => a + s.lines.reduce((b, l) => b + lineSyllables(l).length, 0), 0);
  $('#lyricStats').textContent = `${secs.length} bölüm · ${nl} satır · ${ns} hece`;
}
function changed(rebuild = true) { labels(); persist(); if (rebuild && E) schedule(); }
function applyGenre(k) {
  const g = GENRES[k]; S.genre = k;
  Object.assign(S, { bpm: g.bpm, scale: g.scale, prog: g.prog, swing: g.swing, chord: g.chord, style: g.style, bass: g.bass, reverb: g.rev, drums: { ...g.d } });
  T.bpm.value = S.bpm;
  if (E) { makeChord(); makeBass(); E.revSend.gain.value = S.reverb / 100; }
  renderControls(); changed();
}

async function ensureAudio() {
  if (!E) { await Tone.start(); makeEngine(); T.bpm.value = S.bpm; schedule(); }
  else if (Tone.getContext().state !== 'running') await Tone.start();
}
async function togglePlay() {
  await ensureAudio();
  if (lib.player && lib.player.state === 'started') libStop();
  if (T.state === 'started') { T.stop(); E.chordSyn && E.chordSyn.releaseAll(); setPlayIcon(false); }
  else { T.start('+0.05'); setPlayIcon(true); seqAnim(); }
}
function setPlayIcon(on) { $('#playIcon').setAttribute('d', on ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M8 5v14l11-7z'); }

/* ---------- WAV dışa aktarma ---------- */
function wavBlob(buf) {
  const ch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate;
  const dv = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); dv.setUint32(4, 36 + len * ch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true);
  dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); ws(36, 'data'); dv.setUint32(40, len * ch * 2, true);
  const data = []; for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
  let o = 44; for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([dv], { type: 'audio/wav' });
}
// claude.ai Artifact içinde çalışıyorsa indirme yalnızca platformun 'downloads' yeteneğiyle yapılabilir (wav izinli değil, webm/mp4 izinli).
let DL = null;
try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then((d) => { DL = d; }).catch(() => {}); } catch { /* yok */ }
const inArtifact = () => !!(window.claude && typeof window.claude.use === 'function');
async function download(blob, name) {
  if (inArtifact()) {
    if (!DL) { toast('Bu görünümde dosya kaydı kullanılamıyor'); return; }
    try { await DL.save({ filename: name, data: blob }); toast('Kaydedildi ✓'); }
    catch (e) { toast(e && e.code === 'declined' ? 'Kayıt iptal edildi' : 'Kaydedilemedi: ' + ((e && e.code) || 'hata')); }
    return;
  } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const safeName = (s) => (s || 'sarki').replace(/[^\p{L}\p{N}\- ]/gu, '').trim().replace(/\s+/g, '-') || 'sarki';
async function recordFor(seconds, startFn, stopFn, name) {
  const rec = new Tone.Recorder(); Tone.getDestination().connect(rec);
  rec.start(); startFn();
  const btn = document.activeElement; const t0 = Date.now();
  const iv = setInterval(() => toast(`Kaydediliyor… ${Math.round((Date.now() - t0) / 1000)} / ${Math.round(seconds)} sn`), 1000);
  await new Promise((r) => setTimeout(r, seconds * 1000 + 600));
  clearInterval(iv); stopFn();
  const blob = await rec.stop(); Tone.getDestination().disconnect(rec); rec.dispose();
  const raw = name + (blob.type.includes('mp4') ? (inArtifact() ? '.mp4' : '.m4a') : '.webm');
  if (inArtifact()) await download(blob, raw);
  else { try { const buf = await Tone.getContext().rawContext.decodeAudioData(await blob.arrayBuffer()); await download(wavBlob(buf), name + '.wav'); } catch { await download(blob, raw); } toast('Dışa aktarıldı ✓'); } btn && btn.focus && btn.focus();
}
async function exportSong() {
  await ensureAudio(); if (T.state === 'started') { T.stop(); setPlayIcon(false); }
  schedule(); T.loop = false;
  const secs = ARR.bars * 4 * 60 / S.bpm + 2.5;
  await recordFor(secs, () => { T.start('+0.05', 0); setPlayIcon(true); }, () => { T.stop(); T.loop = true; setPlayIcon(false); }, safeName(S.title));
}

/* ---------- projeler ---------- */
function projList() { try { return JSON.parse(localStorage.getItem('sa-projects') || '{}'); } catch { return {}; } }
function renderProjects() { const p = projList(); $('#projects').innerHTML = Object.keys(p).map((k) => `<option>${esc(k)}</option>`).join('') || '<option value="">(kayıt yok)</option>'; }
function setState(obj) {
  S = sanitize(obj);
  if (E) { T.bpm.value = S.bpm; makeChord(); makeBass(); makeVoice(); for (const k in E.ch) { E.ch[k].volume.value = S.mix[k]; E.ch[k].mute = !!S.mute[k]; } E.revSend.gain.value = S.reverb / 100; E.dlySend.gain.value = S.delay / 100; }
  renderControls(); changed();
}

/* ---------- kütüphane ---------- */
const lib = { list: [], cur: null, player: null, shift: null, buf: null, offset: 0, startedAt: 0, raf: 0 };
async function loadLib() {
  try { lib.list = await (await fetch('sarkilar/index.json', { cache: 'no-cache' })).json(); } catch { lib.list = []; }
  $('#libList').innerHTML = lib.list.length ? lib.list.map((s, i) => `<button class="song" data-i="${i}"><b>${esc(s.baslik)}</b><span>${esc(s.tarz)} · ${esc(s.bpm)} BPM · ${esc(s.keyscale)}</span></button>`).join('') : '<p class="hint">Henüz katalog yok.</p>';
  $('#lyricTpl').innerHTML = '<option value="">Hazır sözlerden yükle…</option>' + lib.list.filter((s) => !s.lyrics.includes('[Instrumental]')).map((s) => `<option value="${esc(s.id)}">${esc(s.baslik)} (${esc(s.tarz)})</option>`).join('');
}
function libRate() { return $('#libTempo').value / 100; }
function libApply() {
  const r = libRate(); const p = +$('#libPitch').value;
  $('#lpV').textContent = (p > 0 ? '+' : '') + p + ' yarım ton'; $('#ltV').textContent = Math.round(r * 100) + '%';
  if (!lib.player) return;
  lib.player.playbackRate = r; lib.shift.pitch = p - 12 * Math.log2(r);
}
async function libOpen(src, title, lyrics) {
  await ensureAudio(); if (T.state === 'started') togglePlay();
  libStop(); toast('Yükleniyor…');
  const buf = new Tone.ToneAudioBuffer(); await buf.load(src);
  if (lib.player) { lib.player.dispose(); lib.shift.dispose(); }
  lib.buf = buf; lib.offset = 0;
  lib.shift = new Tone.PitchShift({ pitch: 0, windowSize: 0.08 }).toDestination();
  lib.player = new Tone.Player(buf).connect(lib.shift);
  lib.player.onstop = () => { if (lib.player && lib.player.state !== 'started') $('#libPlay').textContent = '▶ Çal'; };
  $('#libPlayer').hidden = false; $('#libTitle').textContent = title; $('#libLyrics').textContent = lyrics || '';
  libApply(); libTick(); toast('Hazır');
}
function libPos() { return lib.player && lib.player.state === 'started' ? lib.offset + (Tone.now() - lib.startedAt) * libRate() : lib.offset; }
function libPlay() {
  if (!lib.player) return;
  if (lib.player.state === 'started') { lib.offset = libPos(); lib.player.stop(); $('#libPlay').textContent = '▶ Çal'; return; }
  if (lib.offset >= lib.buf.duration - 0.05) lib.offset = 0;
  lib.startedAt = Tone.now(); lib.player.start(undefined, lib.offset); $('#libPlay').textContent = '⏸ Duraklat';
}
function libStop() { if (lib.player && lib.player.state === 'started') { lib.offset = libPos(); lib.player.stop(); } $('#libPlay').textContent = '▶ Çal'; }
function libTick() {
  cancelAnimationFrame(lib.raf);
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const loop = () => { if (lib.buf) { const p = Math.min(libPos(), lib.buf.duration); $('#libSeek').value = Math.round(p / lib.buf.duration * 1000); $('#libTime').textContent = `${fmt(p)} / ${fmt(lib.buf.duration)}`; } lib.raf = requestAnimationFrame(loop); };
  loop();
}

/* ---------- olaylar ---------- */
function bind() {
  document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
  });
  $('#play').onclick = togglePlay; $('#export').onclick = exportSong;
  document.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); togglePlay(); } });
  $('#title').oninput = (e) => { S.title = e.target.value; persist(); };
  $('#genres').onclick = (e) => { const g = e.target.closest('[data-g]'); if (g) { applyGenre(g.dataset.g); toast(GENRES[g.dataset.g].ad + ' ayarları yüklendi'); } };
  $('#key').onchange = (e) => { S.key = +e.target.value; changed(); };
  $('#scale').onchange = (e) => { S.scale = e.target.value; changed(); };
  $('#prog').onchange = (e) => { S.prog = e.target.value; changed(); };
  $('#bpm').oninput = (e) => { S.bpm = +e.target.value; T.bpm.value = S.bpm; changed(false); renderTimeline(); };
  $('#transpose').oninput = (e) => { S.transpose = +e.target.value; changed(); };
  $('#swing').oninput = (e) => { S.swing = +e.target.value; T.swing = S.swing / 100; changed(false); };
  $('#chordInst').onchange = (e) => { S.chord = e.target.value; E && makeChord(); changed(false); };
  $('#chordStyle').onchange = (e) => { S.style = e.target.value; changed(false); };
  $('#bassInst').onchange = (e) => { S.bass = e.target.value; E && makeBass(); changed(false); };
  $('#voice').onchange = (e) => { S.voice = e.target.value; E && makeVoice(); changed(); };
  $('#reseed').onclick = () => { S.seed = Math.floor(Math.random() * 9999); changed(); toast('Yeni melodi: #' + S.seed); };
  $('#lyricsIn').oninput = lyricStats;
  $('#applyLyrics').onclick = () => { S.lyrics = $('#lyricsIn').value; changed(); renderTimeline(); toast('Sözler melodiye yerleşti'); };
  $('#lyricTpl').onchange = (e) => { const s = lib.list.find((x) => x.id === e.target.value); if (s) { $('#lyricsIn').value = s.lyrics; lyricStats(); } };
  $('#seq').onclick = (e) => {
    const c = e.target.closest('.cell'); if (!c) return;
    const d = c.dataset.d, i = +c.dataset.s; const cur = S.drums[d][i];
    const nx = cur === 'x' ? (d === 'hat' ? 'o' : '.') : cur === 'o' ? '.' : 'x';
    S.drums[d] = S.drums[d].slice(0, i) + nx + S.drums[d].slice(i + 1);
    c.className = `cell ${nx === 'x' ? 'x' : nx === 'o' ? 'o' : ''} ${i % 4 === 0 ? 'q' : ''}`; changed();
  };
  $('#beatClear').onclick = () => { DRUMS.forEach((d) => S.drums[d] = '.'.repeat(16)); renderSeq(); changed(); };
  $('#beatGenre').onclick = () => { S.drums = { ...GENRES[S.genre].d }; renderSeq(); changed(); };
  $('#beatRandom').onclick = () => {
    const r = rng(Date.now());
    for (const d of DRUMS) S.drums[d] = [...S.drums[d]].map((c, i) => (i % 4 !== 0 && r() < 0.12 ? (c === '.' ? 'x' : '.') : c)).join('');
    renderSeq(); changed(); toast('Ritim varyasyonu');
  };
  $('#mixer').oninput = (e) => { const k = e.target.dataset.mix; if (!k) return; S.mix[k] = +e.target.value; $('#mv-' + k).textContent = S.mix[k] + ' dB'; if (E) E.ch[k].volume.value = S.mix[k]; persist(); };
  $('#mixer').onclick = (e) => { const k = e.target.dataset.mute; if (!k) return; S.mute[k] = !S.mute[k]; e.target.classList.toggle('on', S.mute[k]); if (E) E.ch[k].mute = S.mute[k]; persist(); };
  $('#reverb').oninput = (e) => { S.reverb = +e.target.value; if (E) E.revSend.gain.value = S.reverb / 100; changed(false); };
  $('#delay').oninput = (e) => { S.delay = +e.target.value; if (E) E.dlySend.gain.value = S.delay / 100; changed(false); };
  $('#save').onclick = () => { const p = projList(); p[S.title || 'Adsız'] = S; try { localStorage.setItem('sa-projects', JSON.stringify(p)); } catch { toast('Kaydedilemedi'); return; } renderProjects(); $('#projects').value = S.title; toast('Kaydedildi'); };
  $('#load').onclick = () => { const p = projList()[$('#projects').value]; if (p) { setState(p); toast('Açıldı'); } };
  $('#del').onclick = () => { const p = projList(); const k = $('#projects').value; if (k && confirm(`"${k}" silinsin mi?`)) { delete p[k]; localStorage.setItem('sa-projects', JSON.stringify(p)); renderProjects(); } };
  $('#expJson').onclick = () => download(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), safeName(S.title) + '.json');
  $('#impJson').onchange = async (e) => { try { setState(JSON.parse(await e.target.files[0].text())); toast('İçe aktarıldı'); } catch { toast('Geçersiz dosya'); } e.target.value = ''; };
  // kütüphane
  $('#libList').onclick = (e) => {
    const b = e.target.closest('.song'); if (!b) return; const s = lib.list[+b.dataset.i]; lib.cur = s;
    document.querySelectorAll('.song').forEach((x) => x.classList.toggle('on', x === b));
    libOpen('sarkilar/' + s.dosya, s.baslik, s.lyrics.includes('[Instrumental]') ? '(Enstrümantal)' : s.lyrics);
  };
  $('#ownFile').onchange = (e) => { const f = e.target.files[0]; if (f) { lib.cur = null; libOpen(URL.createObjectURL(f), f.name, ''); } };
  $('#libPlay').onclick = libPlay;
  $('#libPitch').oninput = libApply;
  $('#libTempo').oninput = () => { if (lib.player && lib.player.state === 'started') { lib.offset = libPos(); lib.startedAt = Tone.now(); } libApply(); };
  $('#libReset').onclick = () => { $('#libPitch').value = 0; $('#libTempo').value = 100; $('#libTempo').oninput(); };
  $('#libSeek').oninput = (e) => { if (!lib.buf) return; const was = lib.player.state === 'started'; libStop(); lib.offset = e.target.value / 1000 * lib.buf.duration; if (was) libPlay(); };
  $('#libRender').onclick = async () => {
    if (!lib.player) return; libStop();
    const secs = lib.buf.duration / libRate() + 1;
    const name = safeName((lib.cur ? lib.cur.baslik : 'parca') + `_ton${$('#libPitch').value}_tempo${$('#libTempo').value}`);
    await recordFor(secs, () => { lib.offset = 0; libPlay(); }, () => libStop(), name);
  };
  $('#libToStudio').onclick = () => {
    const s = lib.cur; if (!s || s.lyrics.includes('[Instrumental]')) { toast('Bu parçada söz yok'); return; }
    const m = s.keyscale.match(/^([A-G]#?)\s*(major|minor)/i);
    setState({ ...S, title: s.baslik + ' (remix)', lyrics: s.lyrics, bpm: s.bpm, key: m ? NOTES.indexOf(m[1].toUpperCase()) : S.key, scale: m ? m[2].toLowerCase() : S.scale });
    document.querySelector('[data-tab="lyrics"]').click(); toast('Sözler stüdyoya aktarıldı');
  };
}

renderControls(); renderProjects(); bind(); loadLib();
ARR = build(); renderTimeline();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__sa = { build, syllables, wavBlob, sanitize, get S() { return S; } };
