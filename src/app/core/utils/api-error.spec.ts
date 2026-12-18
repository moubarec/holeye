import '@angular/compiler';
import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { apiErrorMessage, apiErrorMessageAsync } from './api-error';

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
