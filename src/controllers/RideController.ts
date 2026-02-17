import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Ride from '../models/Ride';
import Pool from '../models/Pool';
import User from '../models/User';
import { RideStatus, LocationInput, LuggageSize } from '../types';
import { calculateDistance } from '../utils/geo';
import { HTTP_STATUS } from '../config/constants';
import PricingEngine from '../algorithms/PricingEngine';
import PoolMatcher from '../algorithms/PoolMatcher';
import logger from '../utils/logger';

export class RideController {
  /**
   * Create a new ride request
   * POST /api/v1/rides
   */
  static async createRide(req: Request, res: Response): Promise<void> {
    try {
      const {
        userId,
        passengerCount,
        luggage,
        pickupLocation,
        dropoffLocation,
        requestedTime,
      }: {
        userId: string;
        passengerCount: number;
        luggage: LuggageSize[];
        pickupLocation: LocationInput;
        dropoffLocation: LocationInput;
        requestedTime: Date;
      } = req.body;

      // Verify user exists
      const user = await User.findById(userId);
      if (!user) {
        res.status(HTTP_STATUS.NOT_FOUND).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found',
          },
          timestamp: new Date(),
        });
        return;
      }

      // Calculate direct distance
      const directDistance = calculateDistance(
        pickupLocation.latitude,
        pickupLocation.longitude,
        dropoffLocation.latitude,
        dropoffLocation.longitude
      );

      // Get current demand for pricing
      const pendingRidesCount = await Ride.countDocuments({ status: RideStatus.PENDING });
      const availablePoolsCount = await Pool.countDocuments({ status: 'OPEN' });
      const currentDemand = await PricingEngine.calculateDemand(
        pendingRidesCount,
        availablePoolsCount
      );

      // Calculate estimated price (solo ride)
      const estimatedPrice = PricingEngine.calculatePrice({
        baseDistance: directDistance,
        currentDemand,
        isPeakHour: PricingEngine.isPeakHour(new Date(requestedTime)),
        poolSize: 1,
      });

      // Create ride
      const ride = new Ride({
        userId,
        passengerCount,
        luggage,
        pickupLocation: {
          type: 'Point',
          coordinates: [pickupLocation.longitude, pickupLocation.latitude],
          address: pickupLocation.address,
        },
        dropoffLocation: {
          type: 'Point',
          coordinates: [dropoffLocation.longitude, dropoffLocation.latitude],
          address: dropoffLocation.address,
        },
        requestedTime: new Date(requestedTime),
        status: RideStatus.PENDING,
        directDistance,
        estimatedPrice,
      });

      await ride.save();

      logger.info(`Ride created: ${ride._id}`);

      // Trigger matching asynchronously (don't wait)
      PoolMatcher.matchRides().catch((err) => {
        logger.error('Error in background matching:', err);
      });

      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        data: {
          rideId: ride._id,
          estimatedPrice,
          directDistance,
          status: ride.status,
        },
        timestamp: new Date(),
      });
    } catch (error: any) {
      logger.error('Error creating ride:', error);
      res.status(HTTP_STATUS.INTERNAL_ERROR).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message,
        },
        timestamp: new Date(),
      });
    }
  }

  /**
   * Get ride details
   * GET /api/v1/rides/:id
   */
  static async getRide(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        res.status(HTTP_STATUS.BAD_REQUEST).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'Invalid ride ID format',
          },
          timestamp: new Date(),
        });
        return;
      }

      const ride = await Ride.findById(id).populate('poolId').exec();

      if (!ride) {
        res.status(HTTP_STATUS.NOT_FOUND).json({
          success: false,
          error: {
            code: 'RIDE_NOT_FOUND',
            message: 'Ride not found',
          },
          timestamp: new Date(),
        });
        return;
      }

      res.status(HTTP_STATUS.OK).json({
        success: true,
        data: ride,
        timestamp: new Date(),
      });
    } catch (error: any) {
      logger.error('Error getting ride:', error);
      res.status(HTTP_STATUS.INTERNAL_ERROR).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error.message,
        },
        timestamp: new Date(),
      });
    }
  }
}
