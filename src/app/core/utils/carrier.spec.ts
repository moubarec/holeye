import { describe, expect, it } from 'vitest';
import { carrierLabel, shippingMethodLabel } from './carrier';

describe('carrier labels', () => {
  it('keeps a real carrier name', () => {
    expect(carrierLabel('COLISSIMO', 'standard')).toBe('COLISSIMO');
  });

  it('replaces the SERVER placeholder with the shipping method', () => {
    expect(carrierLabel('SERVER', 'standard')).toBe('Standard');
    expect(carrierLabel('serveur', 'express')).toBe('Express');
  });

  it('falls back to a dash when nothing is known', () => {
    expect(carrierLabel('SERVER', null)).toBe('—');
    expect(carrierLabel(undefined, undefined)).toBe('—');
  });

  it('capitalizes the shipping method', () => {
    expect(shippingMethodLabel('standard')).toBe('Standard');
    expect(shippingMethodLabel('')).toBe('');
  });
});
