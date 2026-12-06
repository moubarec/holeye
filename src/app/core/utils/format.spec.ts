import { describe, expect, it, vi } from 'vitest';
import { clampQuantity, downloadBlob, minorToMajor, moneyMinor } from './format';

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

  it('uses a legacy major-unit fallback when minor units are absent', () => {
    expect(moneyMinor(null, 'EUR', 12.5)).toContain('12,50');
  });
});
