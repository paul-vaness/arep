import { Platform } from 'react-native';
import type { Reminder } from '../analytics/insights';

const CHANNEL_ID = 'eggy-reminders';
let handlerReady = false;

export function notificationsSupported(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

export async function initNotifications(): Promise<void> {
  if (!notificationsSupported() || handlerReady) return;
  try {
    const Notifications = await import('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Eggy reminders',
        description: 'Bill due dates, renewals, loan nudges and budget alerts',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 180, 250],
        lightColor: '#00B86B',
      });
    }
    handlerReady = true;
  } catch {
    // Notifications are optional; ignore init failures.
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!notificationsSupported()) return false;
  try {
    await initNotifications();
    const Notifications = await import('expo-notifications');
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const requested = await Notifications.requestPermissionsAsync();
    return Boolean(requested.granted);
  } catch {
    return false;
  }
}

export async function clearReminderNotifications(): Promise<void> {
  if (!notificationsSupported()) return;
  try {
    const Notifications = await import('expo-notifications');
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore
  }
}

/**
 * Replaces all scheduled local reminder notifications with the current due items.
 * Alerts at 9:00 AM one day before a due date, or ~1 minute from now when the
 * due date is today/overdue or the ideal lead time has already passed.
 */
export async function syncReminderNotifications(
  reminders: Reminder[],
  enabled: boolean,
): Promise<number> {
  if (!notificationsSupported()) return 0;
  await clearReminderNotifications();
  if (!enabled) return 0;
  try {
    await initNotifications();
    const Notifications = await import('expo-notifications');
    const now = Date.now();
    let scheduled = 0;
    for (const reminder of reminders) {
      if (!reminder.dueDate) continue;
      const due = new Date(reminder.dueDate);
      if (Number.isNaN(due.getTime())) continue;
      const lead = new Date(due);
      lead.setDate(lead.getDate() - 1);
      lead.setHours(9, 0, 0, 0);
      const triggerAt = lead.getTime() > now + 30_000 ? lead.getTime() : now + 60_000;
      if (triggerAt > now + 1000 * 60 * 60 * 24 * 30) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `eggy-rem-${reminder.id}`,
        content: {
          title: reminder.title,
          body: reminder.subtitle,
          sound: 'default',
          data: { kind: reminder.kind, targetId: reminder.targetId ?? null },
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(triggerAt),
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null),
        } as any,
      });
      scheduled += 1;
    }
    return scheduled;
  } catch {
    return 0;
  }
}
