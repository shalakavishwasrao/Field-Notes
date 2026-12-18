import { Visit } from '../types';

export function getDueFollowUps(visits: Visit[], today: string): Visit[] {
  return visits
    .filter(visit => visit.outcome === 'Follow-up' && !!visit.followUpDate && visit.followUpDate <= today)
    .sort((a, b) => (a.followUpDate || '').localeCompare(b.followUpDate || '') || b.createdAt - a.createdAt);
}

export function getFollowUpNotificationTime(dateKey: string, now: Date): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const scheduledAt = new Date(year, month - 1, day, 9, 0, 0, 0);
  return scheduledAt.getTime() <= now.getTime()
    ? new Date(now.getTime() + 60_000)
    : scheduledAt;
}
