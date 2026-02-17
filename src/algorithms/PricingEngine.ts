import config from '../config';
import { PEAK_HOURS } from '../config/constants';
import { PricingFactors } from '../types';

/**
 * Dynamic Pricing Engine
 * 
 * Formula:
 * basePrice = baseRate * distance
 * demandMultiplier = 1 + (currentDemand / maxCapacity) * maxDemandMultiplier
 * timeMultiplier = isPeakHour ? peakHourMultiplier : 1.0
 * poolDiscount = 1 - (poolDiscountPerPerson * (poolSize - 1))
 * finalPrice = basePrice * demandMultiplier * timeMultiplier * poolDiscount
 * 
 * Time Complexity: O(1)
 * Space Complexity: O(1)
 */
export class PricingEngine {
  /**
   * Calculate dynamic price based on multiple factors
   */
  static calculatePrice(factors: PricingFactors): number {
    const { baseDistance, currentDemand, isPeakHour, poolSize } = factors;

    // Base price calculation
    const basePrice = config.baseRatePerKm * baseDistance;

    // Demand multiplier (surge pricing)
    const demandMultiplier = 1 + currentDemand * config.maxDemandMultiplier;

    // Time-based multiplier
    const timeMultiplier = isPeakHour ? config.peakHourMultiplier : 1.0;

    // Pool discount (more passengers = cheaper per person)
    const poolDiscount = Math.max(
      0.5, // Minimum 50% of base price
      1 - config.poolDiscountPerPerson * Math.max(0, poolSize - 1)
    );

    // Calculate final price
    const finalPrice = basePrice * demandMultiplier * timeMultiplier * poolDiscount;

    return Math.round(finalPrice * 100) / 100; // Round to 2 decimal places
  }

  /**
   * Check if current time is peak hour
   */
  static isPeakHour(date: Date = new Date()): boolean {
    const hour = date.getHours();
    return (
      (hour >= PEAK_HOURS.MORNING_START && hour < PEAK_HOURS.MORNING_END) ||
      (hour >= PEAK_HOURS.EVENING_START && hour < PEAK_HOURS.EVENING_END)
    );
  }

  /**
   * Calculate current demand ratio (0-1)
   * Based on pending rides vs. available pool capacity
   */
  static async calculateDemand(
    pendingRidesCount: number,
    availablePoolsCount: number
  ): Promise<number> {
    if (availablePoolsCount === 0) {
      return 1.0; // Maximum demand
    }

    const demandRatio = pendingRidesCount / (availablePoolsCount * config.maxPoolSize);
    return Math.min(1.0, demandRatio); // Cap at 1.0
  }
}

export default PricingEngine;
