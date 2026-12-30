import { describe, expect, it } from 'vitest';
import { isInvoiceAvailable } from './invoice-availability';

describe('invoice availability', () => {
  it('is available once the order is paid or later', () => {
    expect(isInvoiceAvailable('PAID')).toBe(true);
    expect(isInvoiceAvailable('SHIPPED')).toBe(true);
    expect(isInvoiceAvailable('delivered')).toBe(true);
    expect(isInvoiceAvailable('REFUNDED')).toBe(true);
  });

  it('is not available while payment is pending or the order is cancelled', () => {
    expect(isInvoiceAvailable('CREATED')).toBe(false);
    expect(isInvoiceAvailable('PENDING_PAYMENT')).toBe(false);
    expect(isInvoiceAvailable('FRAUD_REVIEW')).toBe(false);
    expect(isInvoiceAvailable('CANCELLED')).toBe(false);
    expect(isInvoiceAvailable(null)).toBe(false);
    expect(isInvoiceAvailable(undefined)).toBe(false);
  });
});
