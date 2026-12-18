import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DailyPlan, Visit } from '../src/types';
import { getDailyProgress, hasVisitForPlannedShop, isPlannedShopComplete } from '../src/utils/dailyRoute';

const visits: Visit[] = [{
  id: 'visit-1',
  shopId: 'shop-1',
  shopName: 'Green Market',
  outcome: 'Interested',
  notes: '',
  createdAt: 1,
  dateKey: '2026-12-18',
  status: 'Synced',
  retryCount: 0,
}];

const plan: DailyPlan = {
  dateKey: '2026-12-18',
  target: 3,
  stops: [
    { shopId: 'shop-1', shopName: 'Green Market', completed: false },
    { shopId: 'shop-2', shopName: 'Corner Shop', completed: true },
    { shopId: 'shop-3', shopName: 'Book Store', completed: false },
  ],
};

describe('daily route progress', () => {
  it('marks a planned stop complete when a visit exists for its shop', () => {
    assert.equal(hasVisitForPlannedShop(plan.stops[0], visits), true);
    assert.equal(isPlannedShopComplete(plan.stops[0], visits), true);
  });

  it('counts visits and manual completions without counting a shop twice', () => {
    assert.equal(getDailyProgress(visits, plan), 2);
  });

  it('recognizes legacy visits by shop name when no shop ID is available', () => {
    const legacyStop = { shopId: 'legacy-id', shopName: 'GREEN MARKET', completed: false };
    assert.equal(hasVisitForPlannedShop(legacyStop, [{ ...visits[0], shopId: undefined }]), true);
  });
});
