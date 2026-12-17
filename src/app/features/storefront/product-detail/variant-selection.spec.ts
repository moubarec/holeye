import { describe, expect, it } from 'vitest';
import { AttributeDto, ProductVariantDto } from '../../../api/models';
import {
  attributeValuesOf,
  buildAttributeOptions,
  isAttributeValueAvailable,
  resolveVariant
} from './variant-selection';

const attributes = [
  { id: 'attr-color', name: 'Couleur' },
  { id: 'attr-size', name: 'Taille' }
] as AttributeDto[];

const variants = [
  {
    id: 'v1',
    sku: 'SKU-RED-S',
    attributeValues: [
      { attributeId: 'attr-color', attributeValue: 'Rouge' },
      { attributeId: 'attr-size', attributeValue: 'S' }
    ]
  },
  {
    id: 'v2',
    sku: 'SKU-RED-L',
    attributeValues: [
      { attributeId: 'attr-color', attributeValue: 'Rouge' },
      { attributeId: 'attr-size', attributeValue: 'L' }
    ]
  },
  {
    id: 'v3',
    sku: 'SKU-BLUE-S',
    attributeValues: [
      { attributeId: 'attr-color', attributeValue: 'Bleu' },
      { attributeId: 'attr-size', attributeValue: 'S' }
    ]
  }
] as ProductVariantDto[];

describe('variant selection', () => {
  it('groups variant values under backend attribute names', () => {
    expect(buildAttributeOptions(variants, attributes)).toEqual([
      { id: 'attr-color', name: 'Couleur', values: ['Rouge', 'Bleu'] },
      { id: 'attr-size', name: 'Taille', values: ['S', 'L'] }
    ]);
  });

  it('falls back to the attribute id when metadata is unavailable', () => {
    expect(buildAttributeOptions(variants, []).map((option) => option.name)).toEqual(['attr-color', 'attr-size']);
  });

  it('resolves the variant matching all selected attributes', () => {
    expect(attributeValuesOf(variants[1])).toEqual({ 'attr-color': 'Rouge', 'attr-size': 'L' });
    expect(resolveVariant(variants, { 'attr-color': 'Rouge', 'attr-size': 'L' })?.id).toBe('v2');
    expect(resolveVariant(variants, { 'attr-color': 'Bleu', 'attr-size': 'L' })).toBeUndefined();
  });

  it('only offers values that lead to an existing variant', () => {
    expect(isAttributeValueAvailable(variants, { 'attr-color': 'Rouge' }, 'attr-size', 'L')).toBe(true);
    expect(isAttributeValueAvailable(variants, { 'attr-color': 'Bleu' }, 'attr-size', 'L')).toBe(false);
  });
});
