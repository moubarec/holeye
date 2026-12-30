import { describe, expect, it } from 'vitest';
import { relayCarrierLabel } from './relay-carrier';

describe('relay carrier labels', () => {
  it('maps Boxtal network codes to human-readable carrier names', () => {
    expect(relayCarrierLabel('MONDIAL_RELAY')).toBe('Mondial Relay');
    expect(relayCarrierLabel('mondial')).toBe('Mondial Relay');
    expect(relayCarrierLabel('RELAIS_COLIS')).toBe('Relais Colis');
    expect(relayCarrierLabel('CHRONO')).toBe('Chronopost');
    expect(relayCarrierLabel('COLISSIMO')).toBe('Colissimo');
    expect(relayCarrierLabel('COLIS_PRIVE')).toBe('Colis Privé');
    expect(relayCarrierLabel('DHL_PARCEL')).toBe('DHL');
    expect(relayCarrierLabel('GENERIC')).toBe('Transporteur partenaire');
  });

  it('keeps already readable names and brand casing', () => {
    expect(relayCarrierLabel('Mondial Relay')).toBe('Mondial Relay');
    expect(relayCarrierLabel('PostNL')).toBe('PostNL');
    expect(relayCarrierLabel('Boxtal')).toBe('Boxtal');
  });

  it('humanizes unknown codes instead of showing the raw code', () => {
    expect(relayCarrierLabel('NEW_CARRIER_NETWORK')).toBe('New Carrier Network');
    expect(relayCarrierLabel('dpd')).toBe('DPD');
    expect(relayCarrierLabel('some-carrier')).toBe('Some Carrier');
  });

  it('returns an empty label when no provider is set', () => {
    expect(relayCarrierLabel(null)).toBe('');
    expect(relayCarrierLabel(undefined)).toBe('');
    expect(relayCarrierLabel('   ')).toBe('');
  });
});
