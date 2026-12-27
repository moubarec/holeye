import { describe, expect, it } from 'vitest';
import { orderRef } from './order-ref';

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
