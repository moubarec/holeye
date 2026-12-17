import { AttributeDto, ProductVariantDto } from '../../../api/models';

export interface AttributeOption {
  id: string;
  name: string;
  values: string[];
}

export type AttributeSelection = Record<string, string>;

/** Attribute options available across the variants, in discovery order. */
export function buildAttributeOptions(
  variants: ProductVariantDto[],
  attributes: AttributeDto[]
): AttributeOption[] {
  const names = new Map(attributes.map((item) => [item.id, item.name]));
  const options = new Map<string, AttributeOption>();
  for (const variant of variants) {
    for (const value of variant.attributeValues ?? []) {
      if (!value.attributeId || !value.attributeValue) continue;
      const option = options.get(value.attributeId) ?? {
        id: value.attributeId,
        name: names.get(value.attributeId) ?? value.attributeId,
        values: []
      };
      if (!option.values.includes(value.attributeValue)) option.values.push(value.attributeValue);
      options.set(value.attributeId, option);
    }
  }
  return [...options.values()];
}

export function attributeValuesOf(variant: ProductVariantDto): AttributeSelection {
  const values: AttributeSelection = {};
  for (const attribute of variant.attributeValues ?? []) {
    if (attribute.attributeId && attribute.attributeValue) {
      values[attribute.attributeId] = attribute.attributeValue;
    }
  }
  return values;
}

export function variantMatches(variant: ProductVariantDto, selected: AttributeSelection): boolean {
  const values = attributeValuesOf(variant);
  return Object.entries(selected).every(([id, value]) => values[id] === value);
}

export function resolveVariant(
  variants: ProductVariantDto[],
  selected: AttributeSelection
): ProductVariantDto | undefined {
  return variants.find((variant) => variantMatches(variant, selected));
}

/** A value is offered only when it can lead to a real variant selection. */
export function isAttributeValueAvailable(
  variants: ProductVariantDto[],
  selected: AttributeSelection,
  attributeId: string,
  value: string
): boolean {
  return Boolean(resolveVariant(variants, { ...selected, [attributeId]: value }));
}
