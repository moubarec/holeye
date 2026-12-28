import { describe, expect, it } from 'vitest';
import { companyLine, isLegalPage, legalNoticeComplete } from './legal';

describe('legal helpers', () => {
  it('knows the legal page names', () => {
    expect(isLegalPage('cgv')).toBe(true);
    expect(isLegalPage('mentions')).toBe(true);
    expect(isLegalPage('admin')).toBe(false);
    expect(isLegalPage(null)).toBe(false);
  });

  it('builds the footer line from the data that exists', () => {
    expect(companyLine(null)).toBe('');
    expect(companyLine({ legalForm: 'SAS', shareCapital: '10 000 €', rcsCity: 'Paris', rcsNumber: '123 456 789' }))
      .toBe('SAS · capital 10 000 € · RCS Paris 123 456 789');
    expect(companyLine({ rcsNumber: '1' })).toBe('RCS 1');
  });

  it('detects an incomplete legal notice', () => {
    expect(legalNoticeComplete(null)).toBe(false);
    expect(legalNoticeComplete({ legalForm: 'SAS' })).toBe(false);
    const full = Object.fromEntries(['legalForm', 'shareCapital', 'registeredAddress', 'phone', 'email', 'rcsNumber',
      'rcsCity', 'vatNumber', 'publicationDirector', 'hostName', 'hostAddress', 'hostPhone'].map((k) => [k, 'x']));
    expect(legalNoticeComplete(full)).toBe(true);
  });
});
