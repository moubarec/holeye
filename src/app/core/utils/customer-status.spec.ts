import { describe, expect, it } from 'vitest';
import {
  customerOrderStatusLabel,
  customerPaymentStatusLabel,
  customerShipmentStatusLabel
} from './format';

describe('customer-facing status labels', () => {
  it('collapses internal order workflow statuses into generic milestones', () => {
    expect(customerOrderStatusLabel('FRAUD_REVIEW')).toBe('En cours');
    expect(customerOrderStatusLabel('MANUAL_REVIEW')).toBe('En cours');
    expect(customerOrderStatusLabel('ON_HOLD')).toBe('En cours');
    expect(customerOrderStatusLabel('VALIDATED')).toBe('En préparation');
    expect(customerOrderStatusLabel('PICKING')).toBe('En préparation');
    expect(customerOrderStatusLabel('PACKED')).toBe('En préparation');
    expect(customerOrderStatusLabel('PARTIALLY_SHIPPED')).toBe('Expédiée');
    expect(customerOrderStatusLabel('SHIPPED')).toBe('Expédiée');
    expect(customerOrderStatusLabel('DELIVERED')).toBe('Livrée');
    expect(customerOrderStatusLabel('SOME_INTERNAL_STATUS')).toBe('En cours');
  });

  it('hides operational shipment statuses behind customer-friendly labels', () => {
    expect(customerShipmentStatusLabel('ALLOCATED')).toBe('En préparation');
    expect(customerShipmentStatusLabel('LABEL_PURCHASED')).toBe('En préparation');
    expect(customerShipmentStatusLabel('IN_TRANSIT')).toBe('En transit');
    expect(customerShipmentStatusLabel('DELIVERED')).toBe('Livré');
    expect(customerShipmentStatusLabel('SOME_INTERNAL_STATUS')).toBe('En cours');
  });

  it('does not expose disputes or chargebacks as payment statuses to customers', () => {
    expect(customerPaymentStatusLabel('SUCCEEDED')).toBe('Payé');
    expect(customerPaymentStatusLabel('DISPUTED')).toBe('En cours');
    expect(customerPaymentStatusLabel('CHARGEBACK_LOST')).toBe('En cours');
    expect(customerPaymentStatusLabel('CHARGEBACK_WON')).toBe('En cours');
  });
});
