import { describe, expect, it } from 'vitest';
import { validatePriceTiers } from './price-tiers';

describe('validatePriceTiers', () => {
  it('sorts valid tiers by quantity', () => {
    const result = validatePriceTiers([{ minQuantity: 10, discountPercent: 12.5 }, { minQuantity: 3, discountPercent: 5 }]);
    expect(result.error).toBeUndefined();
    expect(result.tiers.map((tier) => tier.minQuantity)).toEqual([3, 10]);
  });

  it('accepts an empty list (removes every tier)', () => {
    expect(validatePriceTiers([])).toEqual({ tiers: [] });
  });

  it.each([
    [[{ minQuantity: 1, discountPercent: 5 }]],
    [[{ minQuantity: 2.5, discountPercent: 5 }]],
    [[{ minQuantity: 3, discountPercent: 0 }]],
    [[{ minQuantity: 3, discountPercent: 95 }]],
    [[{ minQuantity: null, discountPercent: 5 }]],
    [[{ minQuantity: 3, discountPercent: 5 }, { minQuantity: 3, discountPercent: 8 }]],
    [[{ minQuantity: 3, discountPercent: 8 }, { minQuantity: 10, discountPercent: 5 }]]
  ])('refuses %j', (rows) => {
    expect(validatePriceTiers(rows).error).toBeTruthy();
  });
});
