import { EARTH_RADIUS_KM } from '../config/constants';
import { Location } from '../types';

/**
 * Calculate distance between two coordinates using Haversine formula
 * Time Complexity: O(1)
 * Space Complexity: O(1)
 */
export const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

/**
 * Calculate total route distance for a sequence of locations
 * Time Complexity: O(n) where n is number of stops
 * Space Complexity: O(1)
 */
export const calculateRouteDistance = (stops: Location[]): number => {
  let totalDistance = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    const [lon1, lat1] = stops[i].coordinates;
    const [lon2, lat2] = stops[i + 1].coordinates;
    totalDistance += calculateDistance(lat1, lon1, lat2, lon2);
  }
  return totalDistance;
};

/**
 * Check if a point is within a certain radius of another point
 * Time Complexity: O(1)
 * Space Complexity: O(1)
 */
export const isWithinRadius = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  radiusKm: number
): boolean => {
  return calculateDistance(lat1, lon1, lat2, lon2) <= radiusKm;
};
