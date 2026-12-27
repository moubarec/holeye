import { describe, expect, it } from 'vitest';
import { matchesOrderNumber, normalizeOrderNumber, orderLabel, orderRef } from './order-ref';

describe('orderRef', () => {
  it('shortens a UUID to the first 8 characters in upper case', () => {
    expect(orderRef('1ac44323-e25f-4be8-adb0-7cca79dbe2d2')).toBe('#1AC44323');
  });

  it('returns a dash when there is no id', () => {
    expect(orderRef(null)).toBe('—');
    expect(orderRef(undefined)).toBe('—');
    expect(orderRef('')).toBe('—');
  });
});

describe('orderLabel', () => {
  it('shows the order number when there is one', () => {
    expect(orderLabel({ id: '1ac44323-e25f-4be8-adb0-7cca79dbe2d2', orderNumber: 'KABO-4821' })).toBe('KABO-4821');
  });

  it('falls back to the short id for old data', () => {
    expect(orderLabel({ id: '1ac44323-e25f-4be8-adb0-7cca79dbe2d2', orderNumber: null })).toBe('#1AC44323');
    expect(orderLabel(null)).toBe('—');
  });
});

describe('order number search', () => {
  it('ignores case, spaces and dashes', () => {
    expect(normalizeOrderNumber('kabo 4821')).toBe('KABO4821');
    for (const typed of ['KABO-4821', 'kabo4821', 'kabo 4821', '4821', 'abo-48']) {
      expect(matchesOrderNumber('KABO-4821', typed)).toBe(true);
    }
  });

  it('does not match another number or an empty search', () => {
    expect(matchesOrderNumber('KABO-4821', 'MEDI')).toBe(false);
    expect(matchesOrderNumber('KABO-4821', '')).toBe(false);
    expect(matchesOrderNumber(null, 'KABO')).toBe(false);
  });
});
