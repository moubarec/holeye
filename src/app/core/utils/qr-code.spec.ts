import { describe, expect, it } from 'vitest';
import { otpauthQrDataUrl } from './qr-code';

describe('otpauthQrDataUrl', () => {
  const uri = 'otpauth://totp/Holeye:contact%40atelier-lumiere.fr?secret=JBSWY3DPEHPK3PXP&issuer=Holeye';

  it('renders an otpauth URI as an image data URL', () => {
    expect(otpauthQrDataUrl(uri)).toMatch(/^data:image\/gif;base64,/);
  });

  it('refuses anything that is not an otpauth URI', () => {
    expect(otpauthQrDataUrl('https://evil.example/?x=1')).toBeNull();
    expect(otpauthQrDataUrl('javascript:alert(1)')).toBeNull();
    expect(otpauthQrDataUrl('')).toBeNull();
    expect(otpauthQrDataUrl(null)).toBeNull();
  });

  it('is deterministic for the same URI', () => {
    expect(otpauthQrDataUrl(uri)).toBe(otpauthQrDataUrl(uri));
  });
});
