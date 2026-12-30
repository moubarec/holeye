import { PickupRelayDto } from '../../api/models';

export interface RelayDistanceOption {
  relay: PickupRelayDto;
  /** Approximate distance (km) from the centre of the searched postal code. */
  distanceKm: number | null;
}

type GeolocatedRelay = PickupRelayDto & { latitude: number; longitude: number };

const EARTH_RADIUS_KM = 6371;

function hasCoords(relay: PickupRelayDto): relay is GeolocatedRelay {
  return typeof relay.latitude === 'number' && Number.isFinite(relay.latitude)
    && typeof relay.longitude === 'number' && Number.isFinite(relay.longitude)
    && Math.abs(relay.latitude) <= 90 && Math.abs(relay.longitude) <= 180;
}

/** Great-circle distance in kilometres between two WGS84 coordinates. */
export function haversineKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const toRad = (deg: number) => deg * Math.PI / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Sorts relay points by approximate distance from the centre of the searched postal code.
 * We have no geocoded street address for the customer, so the average position of the
 * points belonging to that postal code is used as a proxy (fallback: all returned points).
 * Points without coordinates are kept at the end of the list.
 */
export function sortRelaysByDistance(relays: PickupRelayDto[], postalCode?: string | null): RelayDistanceOption[] {
  const geolocated = relays.filter(hasCoords);
  const targetPostalCode = postalCode?.trim();
  const samePostalCode = targetPostalCode
    ? geolocated.filter((relay) => relay.postalCode?.trim() === targetPostalCode)
    : [];
  const reference = samePostalCode.length > 0 ? samePostalCode : geolocated;
  const center = reference.length > 0
    ? {
        latitude: reference.reduce((sum, r) => sum + r.latitude, 0) / reference.length,
        longitude: reference.reduce((sum, r) => sum + r.longitude, 0) / reference.length
      }
    : null;

  return relays
    .map((relay) => ({
      relay,
      distanceKm: center && hasCoords(relay)
        ? Math.round(haversineKm(center, relay) * 10) / 10
        : null
    }))
    .sort((a, b) => {
      const diff = (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER);
      if (diff !== 0) return diff;
      return (a.relay.name ?? '').localeCompare(b.relay.name ?? '');
    });
}
