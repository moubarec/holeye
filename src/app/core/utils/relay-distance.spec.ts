import { describe, expect, it } from 'vitest';
import { PickupRelayDto } from '../../api/models';
import { haversineKm, sortRelaysByDistance } from './relay-distance';

function relay(code: string, latitude: number | null, longitude: number | null, postalCode = '75001'): PickupRelayDto {
  return {
    id: code,
    code,
    name: `Relais ${code}`,
    latitude,
    longitude,
    postalCode,
    city: 'Paris',
    createdAt: '2026-01-01T00:00:00Z'
  };
}

describe('relay distance', () => {
  it('computes great-circle distance in km', () => {
    expect(haversineKm({ latitude: 48.8566, longitude: 2.3522 }, { latitude: 48.8566, longitude: 2.3522 })).toBe(0);
    // Paris -> Lyon ≈ 392 km
    expect(haversineKm({ latitude: 48.8566, longitude: 2.3522 }, { latitude: 45.764, longitude: 4.8357 }))
      .toBeGreaterThan(390);
    expect(haversineKm({ latitude: 48.8566, longitude: 2.3522 }, { latitude: 45.764, longitude: 4.8357 }))
      .toBeLessThan(395);
  });

  it('sorts relays by distance from the searched postal code centre and keeps ungeolocated points last', () => {
    const far = relay('FAR', 49.2, 2.8, '75002');
    const near = relay('NEAR', 48.857, 2.353, '75001');
    const noCoords = relay('NO-COORDS', null, null);

    const options = sortRelaysByDistance([far, noCoords, near], '75001');

    expect(options.map((o) => o.relay.code)).toEqual(['NEAR', 'FAR', 'NO-COORDS']);
    expect(options[0].distanceKm).not.toBeNull();
    expect(options[0].distanceKm!).toBeLessThan(options[1].distanceKm!);
    expect(options[2].distanceKm).toBeNull();
  });

  it('prefers points from the searched postal code as reference', () => {
    const inPostal = relay('CITY', 45.76, 4.83, '69001');
    const otherPostal = relay('OUT', 48.85, 2.35, '75001');

    const options = sortRelaysByDistance([otherPostal, inPostal], '69001');

    expect(options[0].relay.code).toBe('CITY');
    expect(options[0].distanceKm).toBe(0);
    expect(options[1].distanceKm).toBeGreaterThan(300);
  });
});
