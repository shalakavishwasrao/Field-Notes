import assert from 'node:assert/strict';
import test from 'node:test';
import { Visit } from '../src/types';
import { recoverInterruptedVisits } from '../src/utils/syncQueue';

const makeVisit = (status: Visit['status'], id: string): Visit => ({
  id,
  shopId: 'shop-1',
  shopName: 'Green Market',
  outcome: 'Interested',
  notes: '',
  createdAt: 1,
  dateKey: '2026-01-01',
  status,
  retryCount: 0,
});

test('recovers interrupted syncs as pending without changing other visit states', () => {
  const pending = makeVisit('Pending', 'pending');
  const syncing = makeVisit('Syncing', 'syncing');
  const synced = makeVisit('Synced', 'synced');

  assert.deepEqual(recoverInterruptedVisits([pending, syncing, synced]), [
    pending,
    { ...syncing, status: 'Pending' },
    synced,
  ]);
});
