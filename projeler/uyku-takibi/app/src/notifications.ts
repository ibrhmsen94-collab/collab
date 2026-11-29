import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { mod, suggestedBedtime } from './core/sleep';
import { clock } from './core/stats';
import type { Settings } from './core/types';
import type { T } from './i18n';

const isWeb = Platform.OS === 'web';
const ID = { bedtime: 'bedtime', morning: 'morning', alarm: 'alarm' } as const;

if (!isWeb) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export type PermState = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export async function notifPermission(ask: boolean): Promise<PermState> {
  if (isWeb) {
    if (typeof Notification === 'undefined') return 'unavailable';
    if (ask && Notification.permission === 'default') await Notification.requestPermission();
    return Notification.permission === 'default' ? 'undetermined' : Notification.permission;
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted || !ask || !cur.canAskAgain) return cur.granted ? 'granted' : cur.canAskAgain ? 'undetermined' : 'denied';
  const r = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return r.granted ? 'granted' : 'denied';
}

async function channels(t: T) {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('reminders', {
    name: t('notif.channel'),
    importance: Notifications.AndroidImportance.DEFAULT,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });
  await Notifications.setNotificationChannelAsync('alarm', {
    name: t('notif.alarmChannel'),
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 600, 400, 600],
    bypassDnd: false,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

/** Günlük tekrarlayan hatırlatmaları (yatış, sabah özeti) ayarlara göre yeniden kurar. */
export async function syncDaily(s: Settings, t: T): Promise<void> {
  if (isWeb) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(ID.bedtime);
    await Notifications.cancelScheduledNotificationAsync(ID.morning);
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await channels(t);
    const bed = suggestedBedtime(s);
    if (s.bedtimeReminder) {
      const at = mod(bed - s.windDownMin, 1440);
      await Notifications.scheduleNotificationAsync({
        identifier: ID.bedtime,
        content: { title: t('notif.bedtime.title'), body: t('notif.bedtime.body', { t: clock(bed) }) },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: Math.floor(at / 60), minute: at % 60, channelId: 'reminders' },
      });
    }
    if (s.morningSummary) {
      const at = mod(s.wakeMin + 15, 1440);
      await Notifications.scheduleNotificationAsync({
        identifier: ID.morning,
        content: { title: t('notif.morning.title'), body: t('notif.morning.body') },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: Math.floor(at / 60), minute: at % 60, channelId: 'reminders' },
      });
    }
  } catch {
    // Hatırlatma kurulamaması uygulamayı durdurmamalı
  }
}

/**
 * Güvenlik ağı: takip başlarken en geç kalkış saatine sistem alarmı bildirimi kurulur.
 * Uygulama kapanır/öldürülürse bile kullanıcı uyandırılır. Erken uyandırmada iptal edilir.
 */
export async function scheduleAlarm(at: number, t: T): Promise<void> {
  if (isWeb) return;
  try {
    await channels(t);
    await Notifications.scheduleNotificationAsync({
      identifier: ID.alarm,
      content: { title: t('notif.alarm.title'), body: t('notif.alarm.body'), sound: 'default', priority: 'max', interruptionLevel: 'timeSensitive' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: 'alarm' },
    });
  } catch {
    // izin yoksa uygulama içi alarm yine çalışır
  }
}

export async function cancelAlarm(): Promise<void> {
  if (isWeb) return;
  await Notifications.cancelScheduledNotificationAsync(ID.alarm).catch(() => {});
}

/** Anında bildirim (akıllı alarm / yeterli uyku). Web'de servis çalışanı üzerinden gösterilir. */
export async function notifyNow(title: string, body: string): Promise<void> {
  try {
    if (isWeb) {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(title, { body, tag: 'wake', requireInteraction: true, icon: 'icons/icon-192.png' });
      else new Notification(title, { body, tag: 'wake' });
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: 'default', priority: 'max', interruptionLevel: 'timeSensitive' },
      trigger: Platform.OS === 'android' ? { channelId: 'alarm' } : null,
    });
  } catch {
    // yoksay
  }
}
