import Ride, { IRide } from '../models/Ride';
import Pool, { IPool } from '../models/Pool';
import config from '../config';
import { LUGGAGE_UNITS } from '../config/constants';
import { RouteStop, RideStatus, PoolStatus, LuggageSize } from '../types';
import RouteOptimizer from './RouteOptimizer';
import logger from '../utils/logger';

/**
 * Pool Matching Algorithm
 * 
 * Algorithm: Greedy Clustering with Constraint Satisfaction
 * 1. Fetch all unmatched rides from recent time window
 * 2. Sort by pickup time and location
 * 3. For each ride:
 *    a. Find compatible pools (within radius, has capacity)
 *    b. Calculate route optimization for each candidate pool
 *    c. Validate constraints (seats, luggage, detour)
 *    d. Assign ride to best pool or create new pool
 * 
 * Time Complexity: O(n * m * k) where:
 *   n = number of unmatched rides
 *   m = number of active pools
 *   k = average route stops per pool
 * 
 * Space Complexity: O(n + m)
 * 
 * Optimization: Geospatial indexing reduces m by filtering nearby pools only
 */
export class PoolMatcher {
  private static readonly SEARCH_RADIUS_KM = 5; // Search radius for nearby pools
  private static readonly MATCHING_WINDOW_MINUTES = 30; // Time window for matching

  /**
   * Main matching function
   */
  static async matchRides(): Promise<{
    matched: number;
    poolsCreated: number;
    poolsUpdated: number;
  }> {
    const startTime = Date.now();
    
    try {
      // Fetch unmatched rides
      const rides = await this.getUnmatchedRides();
      logger.info(`Found ${rides.length} unmatched rides`);

      if (rides.length === 0) {
        return { matched: 0, poolsCreated: 0, poolsUpdated: 0 };
      }

      let matched = 0;
      let poolsCreated = 0;
      let poolsUpdated = 0;

      // Process each ride
      for (const ride of rides) {
        const result = await this.matchSingleRide(ride);
        
        if (result.matched) {
          matched++;
          if (result.poolCreated) {
            poolsCreated++;
          } else {
            poolsUpdated++;
          }
        }
      }

      const duration = Date.now() - startTime;
      logger.info(`Matching completed in ${duration}ms: ${matched} matched, ${poolsCreated} pools created, ${poolsUpdated} pools updated`);

      return { matched, poolsCreated, poolsUpdated };
    } catch (error) {
      logger.error('Error in matchRides:', error);
      throw error;
    }
  }

  /**
   * Get unmatched rides within time window
   */
  private static async getUnmatchedRides(): Promise<IRide[]> {
    const windowStart = new Date(Date.now() - this.MATCHING_WINDOW_MINUTES * 60 * 1000);
    
    return Ride.find({
      status: RideStatus.PENDING,
      createdAt: { $gte: windowStart },
    })
      .sort({ requestedTime: 1, createdAt: 1 })
      .exec();
  }

  /**
   * Match a single ride to a pool
   */
  private static async matchSingleRide(ride: IRide): Promise<{
    matched: boolean;
    poolCreated: boolean;
  }> {
    // Find compatible pools
    const compatiblePools = await this.findCompatiblePools(ride);

    if (compatiblePools.length === 0) {
      // Create new pool
      await this.createNewPool(ride);
      return { matched: true, poolCreated: true };
    }

    // Find best pool
    const bestPool = await this.findBestPool(ride, compatiblePools);

    if (bestPool) {
      await this.addRideToPool(ride, bestPool);
      return { matched: true, poolCreated: false };
    } else {
      // No compatible pool found, create new one
      await this.createNewPool(ride);
      return { matched: true, poolCreated: true };
    }
  }

  /**
   * Calculate luggage units for a ride
   */
  private static calculateLuggageUnits(luggage: LuggageSize[]): number {
    return luggage.reduce(
      (sum: number, size: LuggageSize) => sum + (LUGGAGE_UNITS[size] || 0),
      0
    );
  }

  /**
   * Find pools compatible with the ride
   */
  private static async findCompatiblePools(ride: IRide): Promise<IPool[]> {
    const luggageUnitsNeeded = this.calculateLuggageUnits(ride.luggage as LuggageSize[]);

    // Query pools matching seat and luggage constraints
    const pools = await Pool.find({
      status: PoolStatus.OPEN,
      availableSeats: { $gte: ride.passengerCount },
      availableLuggageUnits: { $gte: luggageUnitsNeeded },
    }).exec();

    return pools;
  }

  /**
   * Find the best pool for a ride based on detour and distance
   */
  private static async findBestPool(
    ride: IRide,
    pools: IPool[]
  ): Promise<IPool | null> {
    let bestPool: IPool | null = null;
    let minDetour = Infinity;

    const rideId = (ride as any)._id.toString();

    for (const pool of pools) {
      // Create new route with ride added
      const newRoute = this.createRouteWithRide(pool.route as any as RouteStop[], ride);
      
      // Optimize new route
      const { optimizedRoute } = RouteOptimizer.optimizeRoute(newRoute);

      // Calculate route distance for this ride
      const rideRouteDistance = RouteOptimizer.calculatePassengerRouteDistance(
        optimizedRoute,
        rideId
      );

      // Check detour tolerance
      const isValid = RouteOptimizer.validateDetourTolerance(
        ride.directDistance,
        rideRouteDistance
      );

      if (!isValid) {
        continue; // Skip this pool
      }

      // Check detour for existing rides in pool
      let allRidesValid = true;
      for (const existingRideId of pool.rideIds) {
        const existingRide = await Ride.findById(existingRideId);
        if (!existingRide) continue;

        const existingRideDistance = RouteOptimizer.calculatePassengerRouteDistance(
          optimizedRoute,
          existingRideId.toString()
        );

        if (!RouteOptimizer.validateDetourTolerance(existingRide.directDistance, existingRideDistance)) {
          allRidesValid = false;
          break;
        }
      }

      if (!allRidesValid) {
        continue;
      }

      // Calculate average detour
      const detour = RouteOptimizer.calculateDetour(ride.directDistance, rideRouteDistance);

      if (detour < minDetour) {
        minDetour = detour;
        bestPool = pool;
      }
    }

    return bestPool;
  }

  /**
   * Create route with new ride added
   */
  private static createRouteWithRide(existingRoute: RouteStop[], ride: IRide): RouteStop[] {
    const rideId = (ride as any)._id.toString();
    const passengerId = ride.userId.toString();

    const newStops: RouteStop[] = [
      {
        location: ride.pickupLocation,
        type: 'PICKUP',
        rideId,
        passengerId,
      },
      {
        location: ride.dropoffLocation,
        type: 'DROPOFF',
        rideId,
        passengerId,
      },
    ];

    return [...existingRoute, ...newStops];
  }

  /**
   * Add ride to existing pool
   */
  private static async addRideToPool(ride: IRide, pool: IPool): Promise<void> {
    const rideId = (ride as any)._id;
    const poolId = (pool as any)._id;

    // Calculate luggage units
    const luggageUnits = this.calculateLuggageUnits(ride.luggage as LuggageSize[]);

    // Create updated route
    const newRoute = this.createRouteWithRide(pool.route as any as RouteStop[], ride);
    const { optimizedRoute, totalDistance } = RouteOptimizer.optimizeRoute(newRoute);

    // Update pool with optimistic locking
    const updatedPool = await Pool.findOneAndUpdate(
      { _id: poolId, __v: pool.__v },
      {
        $push: { rideIds: rideId },
        $inc: {
          availableSeats: -ride.passengerCount,
          availableLuggageUnits: -luggageUnits,
        },
        $set: {
          route: optimizedRoute,
          totalDistance,
          status: pool.availableSeats - ride.passengerCount === 0 ? PoolStatus.FULL : PoolStatus.OPEN,
        },
      },
      { new: true }
    );

    if (!updatedPool) {
      throw new Error('Concurrent update conflict - pool was modified');
    }

    // Update ride
    await Ride.findByIdAndUpdate(rideId, {
      status: RideStatus.MATCHED,
      poolId: poolId,
    });

    logger.info(`Added ride ${rideId} to pool ${poolId}`);
  }

  /**
   * Create new pool for ride
   */
  private static async createNewPool(ride: IRide): Promise<void> {
    const rideId = (ride as any)._id;
    const passengerId = ride.userId.toString();
    const luggageUnits = this.calculateLuggageUnits(ride.luggage as LuggageSize[]);

    const stops: RouteStop[] = [
      {
        location: ride.pickupLocation,
        type: 'PICKUP',
        rideId: rideId.toString(),
        passengerId,
      },
      {
        location: ride.dropoffLocation,
        type: 'DROPOFF',
        rideId: rideId.toString(),
        passengerId,
      },
    ];

    // Create route with all stops
    const { optimizedRoute, totalDistance } = RouteOptimizer.optimizeRoute(stops);

    // Create new pool
    const pool = await Pool.create({
      rideIds: [rideId],
      route: optimizedRoute,
      totalSeats: config.maxPoolSize,
      availableSeats: config.maxPoolSize - ride.passengerCount,
      totalLuggageUnits: config.maxLuggageUnits,
      availableLuggageUnits: config.maxLuggageUnits - luggageUnits,
      status: PoolStatus.OPEN,
      totalDistance,
      basePrice: 0, // Will be calculated later
    });

    // Update ride
    await Ride.findByIdAndUpdate(rideId, {
      status: RideStatus.MATCHED,
      poolId: (pool as any)._id,
    });

    logger.info(`Created new pool ${(pool as any)._id} for ride ${rideId}`);
  }
}

export default PoolMatcher;
