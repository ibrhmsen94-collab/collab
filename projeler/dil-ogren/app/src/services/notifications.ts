import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { T } from '../i18n';
import { planReminders } from './reminders';

export const notificationsSupported = Platform.OS !== 'web';

if (notificationsSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function ensurePermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let chain: Promise<void> = Promise.resolve();

/** Planlı hatırlatmaları sıfırlayıp yeniden kurar (çağrılar sıraya alınır, yinelenme olmaz). */
export function syncReminders(o: { enabled: boolean; hour: number; doneToday: boolean; streak: number; langName: string; t: T }) {
  chain = chain.then(async () => {
    if (!notificationsSupported) return;
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!o.enabled || !(await Notifications.getPermissionsAsync()).granted) return;
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('reminders', { name: o.t('notif.channel'), importance: Notifications.AndroidImportance.DEFAULT });
      }
      for (const r of planReminders({ now: Date.now(), hour: o.hour, doneToday: o.doneToday, streak: o.streak })) {
        const content = r.kind === 'daily'
          ? { title: o.t('notif.title'), body: o.t('notif.body', { lang: o.langName }) }
          : { title: o.t('notif.streakTitle', { n: o.streak }), body: o.t('notif.streakBody') };
        await Notifications.scheduleNotificationAsync({
          content,
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: 'reminders' },
        });
      }
    } catch {
      // Bildirim kurulamaması uygulamayı durdurmamalı
    }
  });
  return chain;
}

/** Sunucudan duyuru alabilmek için Expo push jetonu (EAS projectId gerekir). */
export async function getPushToken(): Promise<string | null> {
  if (!notificationsSupported) return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return null;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return null;
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}
