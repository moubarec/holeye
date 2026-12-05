import '@angular/compiler';
import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage } from './api-error';

describe('apiErrorMessage', () => {
  it('uses 422 validation errors from the backend payload', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        code: 'INVALID_QUANTITY',
        message: 'Quantité invalide',
        validationErrors: [{ field: 'quantity', message: 'Le pas doit être respecté' }]
      }
    });

    expect(apiErrorMessage(error)).toBe('Quantité invalide');
  });

  it('falls back for 409 conflicts', () => {
    const error = new HttpErrorResponse({ status: 409, error: {} });
    expect(apiErrorMessage(error)).toContain('conflit');
  });

  it('handles 401 sessions', () => {
    const error = new HttpErrorResponse({ status: 401, error: {} });
    expect(apiErrorMessage(error)).toContain('session');
  });
});
