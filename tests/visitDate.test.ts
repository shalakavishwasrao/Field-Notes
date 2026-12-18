import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getLocalDateKey } from '../src/utils/visitDate';

describe('getLocalDateKey', () => {
  it('formats the local calendar date with zero padding', () => {
    assert.equal(getLocalDateKey(new Date(2026, 0, 5, 13, 30)), '2026-01-05');
  });

  it('uses the date in the local timezone', () => {
    const date = new Date(2026, 11, 18, 23, 59);
    assert.equal(getLocalDateKey(date), '2026-12-18');
  });
});
