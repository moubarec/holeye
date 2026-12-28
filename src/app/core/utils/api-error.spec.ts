import '@angular/compiler';
import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage, apiErrorMessageAsync, apiFieldErrors } from './api-error';

/** jsdom Blob.text() is not always available, so keep instanceof semantics. */
function blobWithText(text: string): Blob {
  return Object.assign(Object.create(Blob.prototype), { text: () => Promise.resolve(text) }) as Blob;
}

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

  it('does not expose an unreadable blob body', () => {
    const error = new HttpErrorResponse({ status: 404, error: blobWithText('not json') });
    expect(apiErrorMessage(error)).toContain('introuvable');
  });

  it('reads the backend error envelope from a blob download response', async () => {
    const message = 'La facture sera disponible une fois cette commande payée.';
    const blob = blobWithText(JSON.stringify({ code: 'INVOICE_NOT_AVAILABLE', message }));

    await expect(apiErrorMessageAsync(new HttpErrorResponse({ status: 409, error: blob }))).resolves.toBe(message);
  });

  it('falls back to the status message for a non-JSON blob body', async () => {
    const blob = blobWithText('<html>error</html>');
    await expect(apiErrorMessageAsync(new HttpErrorResponse({ status: 404, error: blob }))).resolves.toContain('introuvable');
  });
});

describe('apiErrorMessage — messages parlants', () => {
  it('labels the fields of a validation error', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Des informations sont manquantes ou invalides.',
        errors: [{ field: 'billingAddress.postalCode', message: 'Postal code is required' }, { field: 'unitPriceMinor', message: 'Must be positive' }]
      }
    });
    expect(apiErrorMessage(error)).toBe('Code postal : Postal code is required · Unit price minor : Must be positive');
  });

  it('never shows the Angular technical message', () => {
    const error = new HttpErrorResponse({ status: 418, statusText: 'x', url: 'http://api/x' });
    expect(apiErrorMessage(error, 'Message clair')).toBe('Message clair');
  });

  it('hides technical JavaScript errors', () => {
    expect(apiErrorMessage(new TypeError('Cannot read properties of undefined'), 'Message clair')).toBe('Message clair');
    expect(apiErrorMessage(new Error('Texte lisible'), 'Message clair')).toBe('Texte lisible');
  });
});

describe('apiFieldErrors', () => {
  it('maps validation error envelopes by field name', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: {
        code: 'VALIDATION_ERROR',
        errors: [
          { field: 'siteName', message: 'Site name is required' },
          { field: 'latePaymentRate', defaultMessage: 'must not be blank' }
        ],
        validationErrors: [{ field: 'jurisdiction', message: 'must not be blank' }]
      }
    });

    expect(apiFieldErrors(error)).toEqual({
      siteName: 'Site name is required',
      latePaymentRate: 'must not be blank',
      jurisdiction: 'must not be blank'
    });
  });

  it('decodes string JSON bodies and ignores non-validation errors', () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: JSON.stringify({ errors: [{ field: 'email', message: 'invalid email' }] })
    });

    expect(apiFieldErrors(error)).toEqual({ email: 'invalid email' });
    expect(apiFieldErrors(new HttpErrorResponse({ status: 500, error: 'boom' }))).toEqual({});
    expect(apiFieldErrors(new Error('x'))).toEqual({});
  });
});

describe('apiErrorMessage — corps JSON reçu en texte', () => {
  it('decodes a JSON envelope delivered as a string', () => {
    const body = JSON.stringify({ code: 'CONFLICT', message: 'Cette catégorie contient des sous-catégories.', timestamp: 'x' });
    expect(apiErrorMessage(new HttpErrorResponse({ status: 409, error: body }))).toBe('Cette catégorie contient des sous-catégories.');
  });

  it('never prints raw JSON or HTML', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 500, error: '{broken json' }))).toContain('erreur');
    expect(apiErrorMessage(new HttpErrorResponse({ status: 502, error: '<html>Bad gateway</html>' }))).toContain('indisponible');
  });
});
