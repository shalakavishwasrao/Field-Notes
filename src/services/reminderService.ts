import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Visit } from '../types';
import { getFollowUpNotificationTime } from '../utils/followUp';

const CHANNEL_ID = 'follow-ups';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function scheduleFollowUpReminder(visit: Visit): Promise<boolean> {
  if (visit.outcome !== 'Follow-up' || !visit.followUpDate) {
    throw new Error('A follow-up outcome and date are required to schedule a reminder.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Follow-up reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const currentPermissions = await Notifications.getPermissionsAsync();
  const permissions = currentPermissions.granted
    ? currentPermissions
    : await Notifications.requestPermissionsAsync();
  if (!permissions.granted) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Follow-up due',
      body: `Follow up with ${visit.shopName}.`,
      data: { visitId: visit.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: getFollowUpNotificationTime(visit.followUpDate, new Date()),
      channelId: CHANNEL_ID,
    },
  });
  return true;
}
