import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { combineVisitNotes } from '../src/utils/noteTemplates';

describe('combineVisitNotes', () => {
  it('combines selected templates and free text without replacing either', () => {
    assert.equal(
      combineVisitNotes(['Owner unavailable', 'Asked for a price list'], 'Send it next week'),
      'Owner unavailable\nAsked for a price list\nSend it next week',
    );
  });

  it('supports template-only and free-text-only notes', () => {
    assert.equal(combineVisitNotes(['Owner unavailable'], '  '), 'Owner unavailable');
    assert.equal(combineVisitNotes([], 'Remember to call'), 'Remember to call');
  });
});
