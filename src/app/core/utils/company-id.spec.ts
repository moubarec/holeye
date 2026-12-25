import { describe, expect, it } from 'vitest';
import { companyIdForStorage, countryFromVat, isValidCompanyId } from './company-id';

describe('company registration number', () => {
  it('accepts the national formats', () => {
    expect(isValidCompanyId('842 519 663 00027', 'FR')).toBe(true);
    expect(isValidCompanyId('HRB 123456', 'DE')).toBe(true);
    expect(isValidCompanyId('HRB 12345 B', 'DE')).toBe(true);
    expect(isValidCompanyId('12345678901', 'IT')).toBe(true);
    expect(isValidCompanyId('MI-1234567', 'IT')).toBe(true);
    expect(isValidCompanyId('RSSMRA80A01H501U', 'IT')).toBe(true);
    expect(isValidCompanyId('A12345674', 'ES')).toBe(true);
    expect(isValidCompanyId('0123.456.789', 'BE')).toBe(true);
    expect(isValidCompanyId('FN 123456a', 'AT')).toBe(true);
  });

  it('accepts a generic number when the country has no rule', () => {
    expect(isValidCompanyId('ABC-12345', 'SE')).toBe(true);
    expect(isValidCompanyId('ABC-12345', undefined)).toBe(true);
  });

  it('rejects clearly invalid values', () => {
    expect(isValidCompanyId('12', 'DE')).toBe(false);
    expect(isValidCompanyId('###', 'FR')).toBe(false);
    expect(isValidCompanyId('', 'FR')).toBe(true);
  });

  it('finds the country from the VAT prefix', () => {
    expect(countryFromVat('de 123456789')).toBe('DE');
    expect(countryFromVat('EL123456789')).toBe('GR');
    expect(countryFromVat('')).toBeUndefined();
  });

  it('stores the number without spaces', () => {
    expect(companyIdForStorage('hrb 123456')).toBe('HRB123456');
  });
});
