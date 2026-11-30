/** Uygulamadaki dil kodlarıyla aynı tutulur (app/src/data/languages.ts). */
export const TARGET_LANGS = [
  'en', 'es', 'fr', 'de', 'it', 'pt', 'tr', 'ru', 'ar', 'ja', 'ko', 'zh',
  'nl', 'pl', 'sv', 'no', 'da', 'fi', 'el', 'cs', 'ro', 'hu', 'uk', 'he',
  'fa', 'hi', 'bn', 'ur', 'id', 'ms', 'vi', 'th', 'fil', 'sw', 'az',
] as const;
export const UI_LANGS = ['en', 'tr', 'de'] as const;
export type TargetLang = (typeof TARGET_LANGS)[number];

export const LANG_NAMES: Record<TargetLang, string> = {
  en: 'English', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese',
  tr: 'Turkish', ru: 'Russian', ar: 'Arabic', ja: 'Japanese', ko: 'Korean', zh: 'Mandarin Chinese (Simplified)',
  nl: 'Dutch', pl: 'Polish', sv: 'Swedish', no: 'Norwegian (Bokmål)', da: 'Danish', fi: 'Finnish',
  el: 'Greek', cs: 'Czech', ro: 'Romanian', hu: 'Hungarian', uk: 'Ukrainian', he: 'Hebrew',
  fa: 'Persian', hi: 'Hindi', bn: 'Bengali', ur: 'Urdu', id: 'Indonesian', ms: 'Malay',
  vi: 'Vietnamese', th: 'Thai', fil: 'Filipino', sw: 'Swahili', az: 'Azerbaijani',
};
