import { describe, expect, it } from 'vitest';
import { safeReturnUrl } from './safe-url';

describe('safeReturnUrl', () => {
  it('accepts internal paths', () => {
    expect(safeReturnUrl('/checkout?x=1')).toBe('/checkout?x=1');
  });
  it('rejects external, protocol-relative and login urls', () => {
    expect(safeReturnUrl('//evil.com')).toBeNull();
    expect(safeReturnUrl('https://evil.com')).toBeNull();
    expect(safeReturnUrl('/\\evil.com')).toBeNull();
    expect(safeReturnUrl('/auth/login')).toBeNull();
    expect(safeReturnUrl(null)).toBeNull();
  });
});
