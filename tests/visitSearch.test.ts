import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterVisits } from '../src/utils/visitSearch';
import { Visit } from '../src/types';

const visits: Visit[] = [
  { id: '1', shopName: 'Green Market', outcome: 'Interested', notes: 'Ask about produce', createdAt: new Date(2026, 11, 18, 9).getTime(), dateKey: '2026-12-18', status: 'Synced', retryCount: 0 },
  { id: '2', shopName: 'Corner Shop', outcome: 'Follow-up', notes: 'Call the manager', createdAt: new Date(2026, 11, 17, 9).getTime(), dateKey: '2026-12-17', status: 'Synced', retryCount: 0 },
  { id: '3', shopName: 'Green Market', outcome: 'Closed', notes: 'Contract signed', createdAt: new Date(2026, 10, 18, 9).getTime(), dateKey: '2026-11-18', status: 'Synced', retryCount: 0 },
];

describe('filterVisits', () => {
  it('searches shop names, outcomes, notes, and ISO dates', () => {
    assert.deepEqual(filterVisits(visits, 'green', '', 'All').map(visit => visit.id), ['1', '3']);
    assert.deepEqual(filterVisits(visits, 'follow-up', '', 'All').map(visit => visit.id), ['2']);
    assert.deepEqual(filterVisits(visits, 'manager', '', 'All').map(visit => visit.id), ['2']);
    assert.deepEqual(filterVisits(visits, '2026-11-18', '', 'All').map(visit => visit.id), ['3']);
  });

  it('supports date prefixes and combines date and outcome filters', () => {
    assert.deepEqual(filterVisits(visits, '', '2026-12', 'All').map(visit => visit.id), ['1', '2']);
    assert.deepEqual(filterVisits(visits, '', '2026-12', 'Follow-up').map(visit => visit.id), ['2']);
  });

  it('returns all visits in newest-first order when filters are empty', () => {
    assert.deepEqual(filterVisits(visits, '', '', 'All').map(visit => visit.id), ['1', '2', '3']);
  });
});
