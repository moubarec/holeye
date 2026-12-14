import { describe, expect, it, vi } from 'vitest';
import { clampQuantity, downloadBlob, majorToMinor, minorToMajor, money, moneyMinor } from './format';

describe('clampQuantity', () => {
  it('applies the MOQ and quantity step', () => {
    expect(clampQuantity(4, 10, 5)).toBe(10);
    expect(clampQuantity(13, 10, 5)).toBe(15);
  });

  it('normalizes invalid minimum and step values', () => {
    expect(clampQuantity(0, 0, 0)).toBe(1);
  });
});

describe('downloadBlob', () => {
  it('creates a downloadable Blob URL with the requested filename', () => {
    const createObjectURL = vi.fn(() => 'blob:test');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadBlob(new Blob(['test'], { type: 'application/pdf' }), 'facture.pdf');

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
  });
});

describe('minor-unit conversions', () => {
  it('converts EUR minor units to major units', () => {
    expect(minorToMajor(1990, 'EUR')).toBe(19.9);
  });

  it('uses the currency fraction digits (JPY has none, BHD has three)', () => {
    expect(minorToMajor(1234, 'JPY')).toBe(1234);
    expect(minorToMajor(12345, 'BHD')).toBeCloseTo(12.345);
    expect(majorToMinor(1234, 'JPY')).toBe(1234);
    expect(majorToMinor(12.345, 'BHD')).toBe(12345);
  });

  it('rounds major-to-minor conversions to the nearest minor unit', () => {
    expect(majorToMinor(19.999, 'EUR')).toBe(2000);
    expect(majorToMinor(19.994, 'EUR')).toBe(1999);
  });

  it('returns null for absent or non-finite values', () => {
    expect(minorToMajor(null)).toBeNull();
    expect(minorToMajor(undefined)).toBeNull();
    expect(majorToMinor(Number.NaN)).toBeNull();
  });

  it('formats zero- and three-decimal currencies without forced cents', () => {
    const jpy = moneyMinor(1234, 'JPY').replace(/ /g, ' ');
    expect(jpy).toContain('1 234');
    expect(jpy).not.toMatch(/,\d/);
    expect(money(12.345, 'BHD')).toContain('12,345');
  });

  it('falls back to EUR formatting for an unknown currency code', () => {
    expect(money(10, 'not-a-currency')).toContain('10,00');
  });

  it('uses a legacy major-unit fallback when minor units are absent', () => {
    expect(moneyMinor(null, 'EUR', 12.5)).toContain('12,50');
  });
});
