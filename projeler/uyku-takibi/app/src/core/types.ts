export type Lang = 'tr' | 'en';

/** Ölçüm kaynağı: telefon sensörleri, sensörsüz pasif tahmin (ekran kullanımı) veya elle giriş. */
export type Source = 'sensor' | 'passive' | 'manual';

/** Dakikalık evre. Hareket tabanlı (aktigrafi) olduğu için REM ayrı ayırt edilmez. */
export type Stage = 'awake' | 'light' | 'deep';

export interface Session {
  id: string;
  /** ms (epoch) */
  start: number;
  end: number;
  source: Source;
  /** Dakika başına hareket yoğunluğu (0–1). Pasif/elle girişte boş. */
  activity: number[];
  /** Dakika başına ortam sesi (0–1, yalnızca seviye; ses kaydı tutulmaz). */
  noise?: number[];
  /** Kullanıcının sabah notu (1–5) */
  rating?: number;
}

export interface Settings {
  onboarded: boolean;
  lang: Lang;
  /** Hedef uyku (dakika) */
  goalMin: number;
  /** En geç kalkış saati, gece yarısından itibaren dakika (ör. 07:00 → 420) */
  wakeMin: number;
  /** Akıllı alarm penceresi (dakika): kalkıştan önce hafif uykuda uyandırır */
  smartWindow: number;
  /** Hedefe ulaşıldığında (yeterli uyku) erken uyandırma/bildirme */
  wakeWhenRested: boolean;
  bedtimeReminder: boolean;
  /** Yatmadan kaç dakika önce hatırlatılsın */
  windDownMin: number;
  morningSummary: boolean;
  /** Mikrofonla ses seviyesi (horlama/gürültü) ölçümü */
  useMic: boolean;
  /** Sensörsüz pasif tahmin (gece ekran kullanmama aralığı) */
  passive: boolean;
  appLock: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  lang: 'tr',
  goalMin: 480,
  wakeMin: 420,
  smartWindow: 30,
  wakeWhenRested: true,
  bedtimeReminder: true,
  windDownMin: 30,
  morningSummary: true,
  useMic: false,
  passive: true,
  appLock: false,
};

/** Uygulama arka plana/öne geçiş zamanları (pasif tahmin için). Yalnızca son 3 gün tutulur. */
export interface UsageEvent {
  t: number;
  active: boolean;
}

export interface AppData {
  version: 1;
  settings: Settings;
  sessions: Session[];
  usage: UsageEvent[];
}
