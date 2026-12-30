import { tr } from '../i18n/translation.service';

export interface PriceTierRow {
  minQuantity: number | null;
  discountPercent: number | null;
}

export interface PriceTierCheck {
  tiers: { minQuantity: number; discountPercent: number }[];
  error?: string;
}

/** Same rules as the API: at most 10 tiers, quantity 2 or more, discount from 0.01 to 90, a bigger quantity gives a bigger discount. */
export function validatePriceTiers(rows: readonly PriceTierRow[]): PriceTierCheck {
  if (rows.length > 10) return { tiers: [], error: tr('10 paliers au maximum.') };
  const tiers: { minQuantity: number; discountPercent: number }[] = [];
  for (const row of rows) {
    const { minQuantity, discountPercent } = row;
    if (minQuantity == null || !Number.isInteger(minQuantity) || minQuantity < 2) {
      return { tiers: [], error: tr('Chaque quantité doit être un entier de 2 ou plus.') };
    }
    if (discountPercent == null || !(discountPercent >= 0.01 && discountPercent <= 90)) {
      return { tiers: [], error: tr('Chaque remise doit être comprise entre 0,01 et 90 %.') };
    }
    tiers.push({ minQuantity, discountPercent: Math.round(discountPercent * 100) / 100 });
  }
  tiers.sort((a, b) => a.minQuantity - b.minQuantity);
  for (let i = 1; i < tiers.length; i++) {
    if (tiers[i].minQuantity === tiers[i - 1].minQuantity) return { tiers: [], error: tr('Deux paliers ne peuvent pas avoir la même quantité.') };
    if (tiers[i].discountPercent <= tiers[i - 1].discountPercent) return { tiers: [], error: tr('Une quantité plus grande doit donner une remise plus grande.') };
  }
  return { tiers };
}
