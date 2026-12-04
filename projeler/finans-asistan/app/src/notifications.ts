// Yerel bildirimler + arka plan kontrolü. Uzak push gönderimi sunucu/Expo servisi gerektirir (bkz. RAPOR ENGEL).
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { ApiClient } from './api/client';
import { checkAlerts, toInbox } from './core/alerts';
import type { InboxItem } from './core/storage';
import { translator } from './i18n';
import { loadData, loadServerUrl, saveData } from './store';

export const BG_TASK = 'fa-alert-check';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

export async function notify(items: InboxItem[], channelName: string) {
  if (Platform.OS === 'web' || !items.length) return;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('alerts', { name: channelName, importance: Notifications.AndroidImportance.HIGH });
  for (const it of items.slice(0, 5)) {
    await Notifications.scheduleNotificationAsync({ content: { title: it.title, body: it.body, data: { symbol: it.symbol } }, trigger: null });
  }
}

// Arka plan görevi: depolanan alarmları değerlendirir, yerel bildirim gösterir.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(BG_TASK, async () => {
    try {
      const data = await loadData();
      if (!data.settings.notifications || !data.alerts.some((a) => a.active)) return BackgroundTask.BackgroundTaskResult.Success;
      const api = new ApiClient(await loadServerUrl());
      await api.probe(true);
      const t = translator(data.settings.lang);
      const now = Date.now();
      const res = await checkAlerts(data.alerts, data.valueHistory, { quotes: (s) => api.quotes(s), history: (s, r) => api.history(s, r) }, now);
      if (res.triggered.length) {
        const inbox = toInbox(res.triggered, t, data.settings.lang, now, res.currency);
        await saveData({ ...data, alerts: res.alerts, inbox: [...inbox, ...data.inbox].slice(0, 100) });
        await notify(inbox, t('notif.channel'));
      }
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function setBackgroundChecks(enabled: boolean) {
  if (Platform.OS === 'web') return;
  const registered = await TaskManager.isTaskRegisteredAsync(BG_TASK);
  if (enabled && !registered) await BackgroundTask.registerTaskAsync(BG_TASK, { minimumInterval: 15 });
  if (!enabled && registered) await BackgroundTask.unregisterTaskAsync(BG_TASK);
}

export async function expoPushToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    return (await Notifications.getExpoPushTokenAsync()).data;
  } catch {
    return null; // EAS projectId gerektirir
  }
}
