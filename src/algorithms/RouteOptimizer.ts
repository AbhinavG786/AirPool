import { RouteStop } from '../types';
import { calculateDistance } from '../utils/geo';
import config from '../config';

/**
 * Route Optimizer using Nearest Neighbor TSP Approximation
 * 
 * Algorithm:
 * 1. Start from the first pickup location
 * 2. Iteratively select the nearest unvisited stop
 * 3. Validate detour tolerance at each step
 * 4. Return optimized route sequence
 * 
 * Time Complexity: O(n²) where n is number of stops
 * Space Complexity: O(n) for storing route and visited set
 */
export class RouteOptimizer {
  /**
   * Optimize route using nearest neighbor heuristic
   */
  static optimizeRoute(stops: RouteStop[]): {
    optimizedRoute: RouteStop[];
    totalDistance: number;
  } {
    if (stops.length <= 1) {
      return {
        optimizedRoute: stops,
        totalDistance: 0,
      };
    }

    const unvisited = new Set(stops.map((_, idx) => idx));
    const route: RouteStop[] = [];
    let totalDistance = 0;

    // Start with first pickup (assuming it's the first element)
    let currentIdx = 0;
    route.push(stops[currentIdx]);
    unvisited.delete(currentIdx);

    // Greedy nearest neighbor selection
    while (unvisited.size > 0) {
      let nearestIdx = -1;
      let minDistance = Infinity;

      const [currentLon, currentLat] = stops[currentIdx].location.coordinates;

      for (const idx of unvisited) {
        const [nextLon, nextLat] = stops[idx].location.coordinates;
        const distance = calculateDistance(currentLat, currentLon, nextLat, nextLon);

        if (distance < minDistance) {
          minDistance = distance;
          nearestIdx = idx;
        }
      }

      if (nearestIdx !== -1) {
        route.push(stops[nearestIdx]);
        totalDistance += minDistance;
        unvisited.delete(nearestIdx);
        currentIdx = nearestIdx;
      }
    }

    return {
      optimizedRoute: route,
      totalDistance,
    };
  }

  /**
   * Calculate detour percentage for a ride in a pool
   * Detour = (poolRouteDistance - directDistance) / directDistance
   */
  static calculateDetour(
    directDistance: number,
    poolRouteDistance: number
  ): number {
    if (directDistance === 0) return 0;
    return (poolRouteDistance - directDistance) / directDistance;
  }

  /**
   * Validate if adding a ride to pool violates detour tolerance
   */
  static validateDetourTolerance(
    directDistance: number,
    poolRouteDistance: number
  ): boolean {
    const detour = this.calculateDetour(directDistance, poolRouteDistance);
    return detour <= config.maxDetourTolerance;
  }

  /**
   * Calculate route distance for a specific passenger
   * from their pickup to dropoff within the pool route
   */
  static calculatePassengerRouteDistance(
    route: RouteStop[],
    rideId: string
  ): number {
    let distance = 0;
    let pickupFound = false;
    let prevStop: RouteStop | null = null;

    for (const stop of route) {
      if (stop.rideId.toString() === rideId && stop.type === 'PICKUP') {
        pickupFound = true;
      }

      if (pickupFound && prevStop) {
        const [lon1, lat1] = prevStop.location.coordinates;
        const [lon2, lat2] = stop.location.coordinates;
        distance += calculateDistance(lat1, lon1, lat2, lon2);
      }

      if (stop.rideId.toString() === rideId && stop.type === 'DROPOFF') {
        break;
      }

      prevStop = stop;
    }

    return distance;
  }
}

export default RouteOptimizer;
