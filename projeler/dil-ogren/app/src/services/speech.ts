import * as Speech from 'expo-speech';
import { langOf } from '../data/languages';

export function say(text: string, lang: string, slow = false) {
  Speech.stop();
  Speech.speak(text, { language: langOf(lang).tts, rate: slow ? 0.6 : 0.95 });
}
