/**
 * Sensör toplama katmanı: ivmeölçer (10 Hz) → dakikalık hareket; isteğe bağlı mikrofon → dakikalık ses seviyesi.
 * Ses yalnızca seviye (dBFS) olarak okunur; kayıt dosyası 30 dakikada bir silinip yenilenir ve takip bitince silinir.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import {
  RecordingPresets, getRecordingPermissionsAsync, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { accelToActivity, dbToLevel, type Vec } from './core/sleep';
import { STORAGE_KEY } from './core/storage';
import type { PermState } from './notifications';

export const LIVE_KEY = `${STORAGE_KEY}:live`;
const REC_KEY = `${STORAGE_KEY}:rec`;

function discard(uri: string | null | undefined) {
  if (!uri) return;
  try { new File(uri).delete(); } catch { /* zaten yok */ }
}

/** Çökme/öldürme sonrası diskte kalmış ses dosyasını siler (ses kaydı saklanmaz). */
export async function purgeRecordings(): Promise<void> {
  try {
    discard(await AsyncStorage.getItem(REC_KEY));
    await AsyncStorage.removeItem(REC_KEY);
  } catch { /* yoksay */ }
}
const rememberRec = (uri: string | null) => (uri ? AsyncStorage.setItem(REC_KEY, uri) : AsyncStorage.removeItem(REC_KEY)).catch(() => {});

export interface Live {
  start: number;
  activity: number[];
  noise: number[];
  sensor: boolean;
}

export async function loadLive(): Promise<Live | null> {
  try {
    const raw = await AsyncStorage.getItem(LIVE_KEY);
    if (!raw) return null;
    const l = JSON.parse(raw) as Live;
    return typeof l.start === 'number' && Array.isArray(l.activity) && l.start < Date.now()
      ? { start: l.start, activity: l.activity.slice(0, 1440), noise: Array.isArray(l.noise) ? l.noise.slice(0, 1440) : [], sensor: !!l.sensor }
      : null;
  } catch {
    return null;
  }
}
export const saveLive = (l: Live) => AsyncStorage.setItem(LIVE_KEY, JSON.stringify(l)).catch(() => {});
export const clearLive = () => AsyncStorage.removeItem(LIVE_KEY).catch(() => {});

export async function motionPermission(ask: boolean): Promise<PermState> {
  try {
    if (!(await Accelerometer.isAvailableAsync())) return 'unavailable';
    const cur = await Accelerometer.getPermissionsAsync();
    if (cur.granted) return 'granted';
    if (!ask) return cur.canAskAgain ? 'undetermined' : 'denied';
    return (await Accelerometer.requestPermissionsAsync()).granted ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

export async function micPermission(ask: boolean): Promise<PermState> {
  try {
    const cur = ask ? await requestRecordingPermissionsAsync() : await getRecordingPermissionsAsync();
    return cur.granted ? 'granted' : cur.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unavailable';
  }
}

const MIC_OPTIONS = {
  ...RecordingPresets.LOW_QUALITY,
  isMeteringEnabled: true,
  sampleRate: 8000,
  numberOfChannels: 1,
  bitRate: 16000,
};
const ROTATE_MS = 30 * 60_000;

/**
 * Takip etkin olduğu sürece her dakika `onMinute(activity, noise)` çağırır.
 * Hareket sensörü yoksa activity −1 gönderilir (yalnızca süre ölçülür).
 */
export function useSensors(active: boolean, useMic: boolean, onMinute: (activity: number, noise: number) => void) {
  const recorder = useAudioRecorder(MIC_OPTIONS);
  const cb = useRef(onMinute);
  cb.current = onMinute;

  useEffect(() => {
    if (!active) return;
    let samples: Vec[] = [];
    let peakDb = -160;
    let hasSensor = false;
    let micOn = false;
    let stopped = false;
    let rotateAt = 0;
    const subs: { remove: () => void }[] = [];

    (async () => {
      await purgeRecordings();
      if ((await motionPermission(false)) === 'granted' && !stopped) {
        Accelerometer.setUpdateInterval(100);
        subs.push(Accelerometer.addListener((v) => { if (samples.length < 1200) samples.push(v); }));
        hasSensor = true;
      }
      if (useMic && Platform.OS !== 'web' && (await micPermission(false)) === 'granted' && !stopped) {
        try {
          await setAudioModeAsync({ allowsRecording: true, allowsBackgroundRecording: true, shouldPlayInBackground: true, interruptionMode: 'mixWithOthers' });
          await recorder.prepareToRecordAsync();
          if (stopped) return;
          recorder.record();
          void rememberRec(recorder.uri);
          micOn = true;
          rotateAt = Date.now() + ROTATE_MS;
        } catch {
          micOn = false;
        }
      }
    })();

    const meter = setInterval(() => {
      if (!micOn) return;
      const m = recorder.getStatus().metering;
      if (typeof m === 'number' && m > peakDb) peakDb = m;
    }, 1000);
    const minute = setInterval(async () => {
      if (stopped) return;
      const act = hasSensor ? accelToActivity(samples) : -1;
      samples = [];
      cb.current(act, micOn ? dbToLevel(peakDb) : 0);
      peakDb = -160;
      if (micOn && Date.now() >= rotateAt) {
        const uri = recorder.uri;
        try {
          await recorder.stop();
          discard(uri);
          if (stopped) return;
          await recorder.prepareToRecordAsync();
          if (stopped) return;
          recorder.record();
          void rememberRec(recorder.uri);
        } catch {
          micOn = false;
          discard(uri);
        }
        rotateAt = Date.now() + ROTATE_MS;
      }
    }, 60_000);

    return () => {
      stopped = true;
      clearInterval(meter);
      clearInterval(minute);
      subs.forEach((s) => s.remove());
      if (micOn) {
        const uri = recorder.uri;
        micOn = false;
        recorder.stop().catch(() => {}).finally(() => { discard(uri); discard(recorder.uri); void rememberRec(null); });
        setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false }).catch(() => {});
      }
    };
    // recorder nesnesi bileşen ömrü boyunca sabittir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, useMic]);
}
