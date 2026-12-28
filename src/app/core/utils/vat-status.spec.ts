import { describe, expect, it } from 'vitest';
import { vatCheckState, vatCheckTone } from './vat-status';

describe('vatCheckState', () => {
  it('treats a validated flag as valid, even with an old status', () => {
    expect(vatCheckState({ vatValidated: true, vatCheckStatus: 'INVALID' })).toBe('VALID');
  });
  it('keeps invalid and unavailable apart', () => {
    expect(vatCheckState({ vatValidated: false, vatCheckStatus: 'INVALID' })).toBe('INVALID');
    expect(vatCheckState({ vatValidated: false, vatCheckStatus: 'UNAVAILABLE' })).toBe('UNAVAILABLE');
  });
  it('falls back to not checked', () => {
    expect(vatCheckState(null)).toBe('NOT_CHECKED');
    expect(vatCheckState({ vatValidated: false })).toBe('NOT_CHECKED');
  });
  it('uses a red tone only for invalid', () => {
    expect(vatCheckTone('INVALID').text).toContain('red');
    expect(vatCheckTone('UNAVAILABLE').text).toContain('amber');
  });
});
