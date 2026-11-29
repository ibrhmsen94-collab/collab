import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { MIN, asleepSoFar, nextAt, wakeDecision, type WakeReason } from '../core/sleep';
import { clock, clockOf, hm } from '../core/stats';
import type { Session } from '../core/types';
import { cancelAlarm, notifyNow, scheduleAlarm } from '../notifications';
import { useStore } from '../store';
import { saveLive, useSensors, type Live } from '../tracker';
import { font, rounded, useColors } from '../theme';

const SNOOZE = 9 * MIN;

/** Web'de bildirim sesi olmadığından kısa bip dizisi çalınır. */
function webBeep() {
  if (Platform.OS !== 'web') return;
  try {
    const Ctx = (window as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [0, 0.4, 0.8].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.32);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch { /* yoksay */ }
}

export function SleepMode({ initial, onFinish }: { initial: Live; onFinish: (s: Session | null) => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data, t, addSession } = useStore();
  const st = data.settings;
  const [live, setLive] = useState<Live>(initial);
  const [now, setNow] = useState(Date.now());
  const [wake, setWake] = useState<WakeReason | null>(null);
  const snoozeUntil = useRef(0);
  const liveRef = useRef(live);
  liveRef.current = live;
  const deadline = nextAt(live.start, st.wakeMin);

  useEffect(() => {
    activateKeepAwakeAsync('sleep').catch(() => {}); // izin yoksa ekran kararabilir; takip yine sürer
    void scheduleAlarm(deadline, t);
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      clearInterval(id);
      deactivateKeepAwake('sleep').catch(() => {});
    };
    // yalnızca başlangıçta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ring = useCallback((reason: WakeReason) => {
    setWake(reason);
    const asleep = hm(asleepSoFar(liveRef.current.activity.map((a) => Math.max(0, a))));
    const [title, body] = reason === 'rested'
      ? [t('notif.rested.title'), t('notif.rested.body', { t: asleep })]
      : reason === 'smart' ? [t('notif.smart.title'), t('notif.smart.body')] : [t('notif.alarm.title'), t('notif.alarm.body')];
    void notifyNow(title, body);
  }, [t]);

  useSensors(!wake, st.useMic, (act, noise) => {
    const next: Live = {
      ...liveRef.current,
      activity: [...liveRef.current.activity, act].slice(0, 1440),
      noise: [...liveRef.current.noise, noise].slice(0, 1440),
      sensor: liveRef.current.sensor || act >= 0,
    };
    setLive(next);
    void saveLive(next);
    const t0 = Date.now();
    if (t0 < snoozeUntil.current) return;
    const activity = next.activity.map((a) => Math.max(0, a));
    const reason = next.sensor
      ? wakeDecision(activity, next.start, t0, st)
      : t0 >= deadline ? 'deadline' : null;
    if (reason) ring(reason);
  });

  // Ertelenmiş alarmın zamanı geldi mi?
  useEffect(() => {
    if (!wake && snoozeUntil.current && now >= snoozeUntil.current) {
      snoozeUntil.current = 0;
      ring('deadline');
    }
  }, [now, wake, ring]);

  // Alarm çalarken titreşim/bip
  useEffect(() => {
    if (!wake) return;
    const buzz = () => {
      if (Platform.OS === 'web') webBeep();
      else void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    };
    buzz();
    const id = setInterval(buzz, 2000);
    return () => clearInterval(id);
  }, [wake]);

  const finish = (rating?: number) => {
    void cancelAlarm();
    const l = liveRef.current;
    const end = Date.now();
    if (end - l.start < 10 * MIN) return onFinish(null);
    const session: Session = {
      id: `s${l.start}`, start: l.start, end, source: l.sensor ? 'sensor' : 'manual',
      activity: l.sensor ? l.activity.map((a) => Math.max(0, a)) : [],
      ...(l.noise.some((x) => x > 0) ? { noise: l.noise } : {}),
      ...(rating ? { rating } : {}),
    };
    addSession(session);
    onFinish(session);
  };

  const snooze = () => {
    snoozeUntil.current = Date.now() + SNOOZE;
    setWake(null);
    void cancelAlarm().then(() => scheduleAlarm(snoozeUntil.current, t));
  };

  const d = new Date(now);
  const timeStr = clock(d.getHours() * 60 + d.getMinutes());
  const elapsed = Math.round((now - live.start) / MIN);
  const asleep = live.sensor ? asleepSoFar(live.activity.map((a) => Math.max(0, a))) : 0;

  if (wake) {
    const msg = wake === 'rested' ? t('wake.rested', { t: hm(asleep) }) : wake === 'smart' ? t('wake.smart') : t('wake.deadline');
    return (
      <View style={[s.full, { backgroundColor: c.night, paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }]} testID="wake-screen">
        <Text style={[s.clock, { color: '#FFFFFF', fontFamily: rounded }]}>{timeStr}</Text>
        <Text style={[s.title, { color: '#FFFFFF', fontFamily: font }]}>{t('wake.title')}</Text>
        <Text testID="wake-msg" style={[s.sub, { color: '#C7C7E0', fontFamily: font }]}>{msg}</Text>
        <View style={{ flex: 1 }} />
        <Text style={[s.sub, { color: '#C7C7E0', fontFamily: font, marginBottom: 12 }]}>{t('wake.rate')}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 14, marginBottom: 28 }}>
          {['😫', '😕', '😐', '🙂', '😄'].map((e, i) => (
            <Pressable key={e} testID={`rate-${i + 1}`} accessibilityRole="button" accessibilityLabel={`${i + 1}/5`} onPress={() => finish(i + 1)} style={s.emoji}>
              <Text style={{ fontSize: 30 }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable testID="wake-stop" accessibilityRole="button" onPress={() => finish()} style={[s.bigBtn, { backgroundColor: '#FFFFFF' }]}>
          <Text style={[s.bigText, { color: '#000', fontFamily: font }]}>{t('wake.stop')}</Text>
        </Pressable>
        <Pressable testID="wake-snooze" accessibilityRole="button" onPress={snooze} style={[s.bigBtn, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
          <Text style={[s.bigText, { color: '#FFFFFF', fontFamily: font }]}>{t('wake.snooze')}</Text>
        </Pressable>
      </View>
    );
  }

  const windowStart = deadline - st.smartWindow * MIN;
  return (
    <View style={[s.full, { backgroundColor: c.night, paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }]} testID="sleep-mode">
      <Text style={[s.small, { color: c.nightText, fontFamily: font }]}>{t('track.title')}</Text>
      <Text testID="sleep-clock" style={[s.clock, { color: c.nightText, fontFamily: rounded }]}>{timeStr}</Text>
      <Text testID="alarm-window" style={[s.sub, { color: c.nightText, fontFamily: font }]}>
        ⏰ {t('track.alarm', { a: clockOf(st.smartWindow ? windowStart : deadline), b: clockOf(deadline) })}
      </Text>
      {st.wakeWhenRested ? <Text style={[s.small, { color: c.nightText, fontFamily: font, marginTop: 6 }]}>{t('track.rested')}</Text> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 36, marginTop: 40 }}>
        <View style={{ alignItems: 'center' }}>
          <Text style={[s.small, { color: c.nightText, fontFamily: font }]}>{t('track.elapsed')}</Text>
          <Text testID="elapsed" style={[s.metric, { color: c.nightText, fontFamily: rounded }]}>{hm(elapsed)}</Text>
        </View>
        {live.sensor ? (
          <View style={{ alignItems: 'center' }}>
            <Text style={[s.small, { color: c.nightText, fontFamily: font }]}>{t('track.asleep')}</Text>
            <Text style={[s.metric, { color: c.nightText, fontFamily: rounded }]}>{hm(asleep)}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1 }} />
      <Text style={[s.small, { color: c.nightText, fontFamily: font, textAlign: 'center', marginBottom: 16, paddingHorizontal: 24 }]}>
        {initial.sensor || live.activity.some((a) => a >= 0) ? t('track.keepOpen') : t('track.noSensor')}
      </Text>
      <Pressable testID="track-stop" accessibilityRole="button" onPress={() => finish()} style={[s.bigBtn, { backgroundColor: 'rgba(255,255,255,0.10)' }]}>
        <Text style={[s.bigText, { color: c.nightText, fontFamily: font }]}>{t('track.stop')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  full: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'stretch', paddingHorizontal: 24 },
  clock: { fontSize: 88, fontWeight: '200', textAlign: 'center', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  title: { fontSize: 34, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  sub: { fontSize: 17, textAlign: 'center', marginTop: 6 },
  small: { fontSize: 15, textAlign: 'center', opacity: 0.8 },
  metric: { fontSize: 28, fontWeight: '500', marginTop: 4 },
  bigBtn: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginTop: 12, maxWidth: 480, width: '100%', alignSelf: 'center' },
  bigText: { fontSize: 17, fontWeight: '600' },
  emoji: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
});
