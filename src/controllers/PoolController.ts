import { Request, Response } from 'express';
import Pool from '../models/Pool';
import { PoolStatus } from '../types';
import { HTTP_STATUS } from '../config/constants';
import PoolMatcher from '../algorithms/PoolMatcher';
import logger from '../utils/logger';

export class PoolController {
  /**
   * Get available pools near a location
   * GET /api/v1/pools/available
   */
  static async getAvailablePools(req: Request, res: Response): Promise<void> {
    try {
      const { latitude, longitude, radiusKm } = req.query as {
        latitude: string;
        longitude: string;
        radiusKm: string;
      };

      const lat = parseFloat(latitude);
      const lon = parseFloat(longitude);
      const radius = parseFloat(radiusKm || '5');

      const pools = await Pool.find({
        status: PoolStatus.OPEN,
        availableSeats: { $gt: 0 },
        'route.location': {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [lon, lat],
            },
            $maxDistance: radius * 1000, // Convert to meters
          },
        },
      })
        .limit(20)
        .populate('rideIds')
        .exec();

      res.status(HTTP_STATUS.OK).json({
        success: true,
        data: {
          pools,
          count: pools.length,
        },
        timestamp: new Date(),
      });
    } catch (error: any) {
      logger.error('Error getting available pools:', error);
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
   * Manually trigger matching algorithm
   * POST /api/v1/pools/match
   */
  static async triggerMatching(_req: Request, res: Response): Promise<void> {
    try {
      const result = await PoolMatcher.matchRides();

      res.status(HTTP_STATUS.OK).json({
        success: true,
        data: result,
        timestamp: new Date(),
      });
    } catch (error: any) {
      logger.error('Error in manual matching:', error);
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
