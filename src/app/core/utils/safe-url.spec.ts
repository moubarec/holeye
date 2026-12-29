import { describe, expect, it } from 'vitest';
import { externalHttpUrl, safeReturnUrl } from './safe-url';

describe('externalHttpUrl', () => {
  it('accepts http and https addresses', () => {
    expect(externalHttpUrl('https://carrier.example/label.pdf')).toBe('https://carrier.example/label.pdf');
    expect(externalHttpUrl('http://carrier.example/t')).toBe('http://carrier.example/t');
  });
  it('rejects scripts, relative paths, empty and invalid values', () => {
    expect(externalHttpUrl('javascript:alert(1)')).toBeNull();
    expect(externalHttpUrl('data:text/html,x')).toBeNull();
    expect(externalHttpUrl('/relative')).toBeNull();
    expect(externalHttpUrl('')).toBeNull();
    expect(externalHttpUrl(null)).toBeNull();
  });
});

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
