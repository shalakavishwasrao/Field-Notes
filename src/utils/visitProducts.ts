import { ProductInterest } from '../types';

export type ProductInterestDraft = Omit<ProductInterest, 'quantity' | 'unit'> & {
  id: string;
  quantity: string;
  unit: string;
};

export type ProductInterestResult =
  | { valid: true; products: ProductInterest[] }
  | { valid: false; message: string };

export function formatProductInterest(product: ProductInterest): string {
  const details = [
    product.quantity !== undefined ? `${product.quantity}${product.unit ? ` ${product.unit}` : ''}` : product.unit || '',
    product.sampleRequested ? 'Sample requested' : '',
    product.orderInterest ? 'Interested in order' : '',
  ].filter(Boolean);
  return [product.productName, ...details].join(' · ');
}

export function normalizeProductInterests(drafts: ProductInterestDraft[]): ProductInterestResult {
  const entered = drafts.filter(draft =>
    draft.productName.trim() ||
    draft.quantity.trim() ||
    draft.unit.trim() ||
    draft.sampleRequested ||
    draft.orderInterest,
  );
  const products: ProductInterest[] = [];

  for (const draft of entered) {
    const productName = draft.productName.trim();
    if (!productName) return { valid: false, message: 'Enter a product name or remove the empty product row.' };

    const quantityText = draft.quantity.trim();
    const quantity = quantityText ? Number(quantityText) : undefined;
    if (quantityText && (quantity === undefined || !Number.isFinite(quantity) || quantity <= 0)) {
      return { valid: false, message: 'Quantity must be a number greater than zero.' };
    }

    products.push({
      productName,
      quantity,
      unit: draft.unit.trim() || undefined,
      sampleRequested: draft.sampleRequested,
      orderInterest: draft.orderInterest,
    });
  }
  return { valid: true, products };
}
