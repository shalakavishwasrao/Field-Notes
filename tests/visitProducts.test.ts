import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatProductInterest, normalizeProductInterests, ProductInterestDraft } from '../src/utils/visitProducts';

const draft = (values: Partial<ProductInterestDraft> = {}): ProductInterestDraft => ({
  id: 'draft-1',
  productName: '',
  quantity: '',
  unit: '',
  sampleRequested: false,
  orderInterest: false,
  ...values,
});

describe('normalizeProductInterests', () => {
  it('keeps entered products with quantities, samples, and order interest', () => {
    assert.deepEqual(normalizeProductInterests([
      draft({ productName: '  Green Tea ', quantity: ' 4 ', unit: 'boxes', sampleRequested: true }),
      draft({ id: 'draft-2', productName: 'Coffee', orderInterest: true }),
    ]), {
      valid: true,
      products: [
        { productName: 'Green Tea', quantity: 4, unit: 'boxes', sampleRequested: true, orderInterest: false },
        { productName: 'Coffee', quantity: undefined, unit: undefined, sampleRequested: false, orderInterest: true },
      ],
    });
  });

  it('ignores unused rows but rejects details without a product name', () => {
    assert.deepEqual(normalizeProductInterests([draft()]), { valid: true, products: [] });
    assert.deepEqual(normalizeProductInterests([draft({ sampleRequested: true })]), {
      valid: false,
      message: 'Enter a product name or remove the empty product row.',
    });
  });

  it('rejects invalid quantities', () => {
    assert.deepEqual(normalizeProductInterests([draft({ productName: 'Coffee', quantity: 'many' })]), {
      valid: false,
      message: 'Quantity must be a number greater than zero.',
    });
  });
});

describe('formatProductInterest', () => {
  it('shows quantity, sample request, and order interest', () => {
    assert.equal(formatProductInterest({
      productName: 'Green Tea',
      quantity: 4,
      unit: 'boxes',
      sampleRequested: true,
      orderInterest: true,
    }), 'Green Tea · 4 boxes · Sample requested · Interested in order');
  });
});
