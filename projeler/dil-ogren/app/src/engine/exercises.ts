import type { AiTerms, Concept, Term } from '../data/course';
import { termFor } from '../data/course';
import { shuffle, type Rng } from './rng';

export type Exercise =
  | { kind: 'pick'; concept: string; prompt: string; emoji: string; options: string[]; answer: string }
  | { kind: 'reverse'; concept: string; prompt: string; rom?: string; options: string[]; answer: string }
  | { kind: 'listen'; concept: string; say: string; options: string[]; answer: string }
  | { kind: 'type'; concept: string; prompt: string; emoji: string; accepted: string[]; answer: string }
  | { kind: 'match'; pairs: { concept: string; left: string; right: string }[] };

export interface LessonInput {
  concepts: Concept[];
  /** dikkat dağıtıcı seçenekler için ek kavramlar (diğer üniteler) */
  pool: Concept[];
  target: string;
  ui: string;
  latin: boolean;
  ai?: AiTerms;
  rng: Rng;
  /** öncelikli tekrar edilecek kavram kimlikleri (zayıf kelimeler) */
  focus?: string[];
}

const label = (t: Term | undefined) => t?.text ?? '';

function distractors(correct: string, all: string[], n: number, rng: Rng) {
  return shuffle([...new Set(all.filter((x) => x && x !== correct))], rng).slice(0, n);
}

export function buildLesson(i: LessonInput, size = 10): Exercise[] {
  const usable = i.concepts.filter((c) => termFor(c, i.target, i.ai) && termFor(c, i.ui, i.ai));
  if (usable.length < 2) return [];
  const poolT = [...usable, ...i.pool].map((c) => label(termFor(c, i.target, i.ai)));
  const poolU = [...usable, ...i.pool].map((c) => label(termFor(c, i.ui, i.ai)));
  const focus = new Set(i.focus ?? []);
  const order = [
    ...shuffle(usable.filter((c) => focus.has(c.id)), i.rng),
    ...shuffle(usable.filter((c) => !focus.has(c.id)), i.rng),
  ];

  const kinds: ('pick' | 'reverse' | 'listen' | 'type')[] = ['pick', 'reverse', 'listen', i.latin ? 'type' : 'pick'];
  const out: Exercise[] = [];
  for (let k = 0; out.length < size - 1; k++) {
    const c = order[k % order.length];
    const tt = termFor(c, i.target, i.ai)!;
    const ut = termFor(c, i.ui, i.ai)!;
    const kind = kinds[k % kinds.length];
    const opts = (correct: string, pool: string[]) => shuffle([correct, ...distractors(correct, pool, 3, i.rng)], i.rng);
    if (kind === 'pick') out.push({ kind, concept: c.id, prompt: ut.text, emoji: c.emoji, options: opts(tt.text, poolT), answer: tt.text });
    else if (kind === 'reverse') out.push({ kind, concept: c.id, prompt: tt.text, rom: tt.rom, options: opts(ut.text, poolU), answer: ut.text });
    else if (kind === 'listen') out.push({ kind, concept: c.id, say: tt.text, options: opts(tt.text, poolT), answer: tt.text });
    else out.push({ kind: 'type', concept: c.id, prompt: ut.text, emoji: c.emoji, accepted: [tt.text, ...(tt.rom ? [tt.rom] : [])], answer: tt.text });
  }
  const pairs = shuffle(usable, i.rng).slice(0, 4).map((c) => ({
    concept: c.id, left: label(termFor(c, i.ui, i.ai)), right: label(termFor(c, i.target, i.ai)),
  }));
  out.splice(Math.min(4, out.length), 0, { kind: 'match', pairs });
  return out;
}
