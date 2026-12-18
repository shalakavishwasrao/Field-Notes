import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Visit } from '../src/types';
import { getDueFollowUps, getFollowUpNotificationTime } from '../src/utils/followUp';

const makeVisit = (id: string, outcome: Visit['outcome'], followUpDate?: string): Visit => ({
  id,
  shopName: `Shop ${id}`,
  outcome,
  followUpDate,
  notes: '',
  createdAt: Number(id),
  dateKey: '2026-12-18',
  status: 'Pending',
  retryCount: 0,
});

describe('follow-up reminders', () => {
  it('finds due and overdue follow-ups in due-date order only', () => {
    const visits = [
      makeVisit('1', 'Follow-up', '2026-12-18'),
      makeVisit('2', 'Follow-up', '2026-12-17'),
      makeVisit('3', 'Interested', '2026-12-17'),
      makeVisit('4', 'Follow-up', '2026-12-19'),
    ];
    assert.deepEqual(getDueFollowUps(visits, '2026-12-18').map(visit => visit.id), ['2', '1']);
  });

  it('schedules at 9am local time on the selected date', () => {
    const now = new Date(2026, 11, 17, 15, 0);
    assert.equal(getFollowUpNotificationTime('2026-12-18', now).getTime(), new Date(2026, 11, 18, 9).getTime());
  });

  it('schedules a same-day reminder shortly ahead when 9am has passed', () => {
    const now = new Date(2026, 11, 18, 10, 0);
    assert.equal(getFollowUpNotificationTime('2026-12-18', now).getTime(), now.getTime() + 60_000);
  });
});
