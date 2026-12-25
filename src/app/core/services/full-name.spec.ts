import { describe, expect, it } from 'vitest';
import { fullName } from '../utils/full-name';

describe('fullName', () => {
  it('puts the family name first', () => {
    expect(fullName('Claire', 'Durand')).toBe('Durand Claire');
  });

  it('trims and tolerates a missing part', () => {
    expect(fullName(' Claire ', ' Durand ')).toBe('Durand Claire');
    expect(fullName(null, 'Durand')).toBe('Durand');
    expect(fullName('Claire', undefined)).toBe('Claire');
  });

  it('returns null when both parts are empty', () => {
    expect(fullName('', ' ')).toBeNull();
    expect(fullName(null, null)).toBeNull();
  });
});
