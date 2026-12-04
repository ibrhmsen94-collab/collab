import { z } from 'zod';
import { TARGET_LANGS, UI_LANGS } from './languages.js';

const text = (max: number) => z.string().trim().min(1).max(max);
export const Target = z.enum(TARGET_LANGS);
export const Ui = z.enum(UI_LANGS);
export const Level = z.enum(['beginner', 'elementary', 'intermediate', 'advanced']);
export const Scenario = z.enum(['free', 'cafe', 'hotel', 'directions', 'introductions', 'shopping', 'doctor']);

export const TutorIn = z.object({
  target: Target,
  ui: Ui,
  level: Level,
  scenario: Scenario,
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: text(800), sig: z.string().max(100).optional() }).strict())
    .min(1)
    .max(20)
    .refine((m) => m[m.length - 1].role === 'user', 'son mesaj kullanıcıdan olmalı'),
}).strict();

export const ExplainIn = z.object({
  target: Target,
  ui: Ui,
  prompt: text(200),
  expected: text(200),
  given: text(200),
}).strict();

export const UnitIn = z.object({
  target: Target,
  words: z.array(z.object({ id: z.string().regex(/^[a-z0-9_]{1,32}$/), en: text(40) })).min(1).max(12),
}).strict();

export const GoogleIn = z.object({ idToken: z.string().min(20).max(4096) }).strict();
export const PushIn = z.object({ token: z.string().regex(/^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$/) }).strict();
export const BroadcastIn = z.object({ title: text(60), body: text(180) }).strict();

// Model çıktıları
export const TutorOut = z.object({
  reply: z.string(),
  translation: z.string(),
  correction: z.string().nullable(),
  tip: z.string().nullable(),
});
export const ExplainOut = z.object({ explanation: z.string() });
export const UnitOut = z.object({
  items: z.array(z.object({ id: z.string(), text: z.string(), romanization: z.string().nullable() })),
});

export type TutorReq = z.infer<typeof TutorIn>;
export type ExplainReq = z.infer<typeof ExplainIn>;
export type UnitReq = z.infer<typeof UnitIn>;
export type TutorRes = z.infer<typeof TutorOut>;
export type ExplainRes = z.infer<typeof ExplainOut>;
export type UnitRes = z.infer<typeof UnitOut>;
