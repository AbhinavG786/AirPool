import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Ride from '../models/Ride';
import Pool from '../models/Pool';
import Booking from '../models/Booking';
import { RideStatus, BookingStatus, PoolStatus, LuggageSize } from '../types';
import { HTTP_STATUS, LUGGAGE_UNITS } from '../config/constants';
import PricingEngine from '../algorithms/PricingEngine';
import logger from '../utils/logger';

export class BookingController {
  /**
   * Create a booking (confirm ride)
   * POST /api/v1/bookings
   */
  static async createBooking(req: Request, res: Response): Promise<void> {
    try {
      const { userId, rideId } = req.body;

      // Find ride
      const ride = await Ride.findById(rideId);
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

      // Check if already booked
      const existingBooking = await Booking.findOne({
        rideId,
        status: { $ne: BookingStatus.CANCELLED },
      });

      if (existingBooking) {
        res.status(HTTP_STATUS.CONFLICT).json({
          success: false,
          error: {
            code: 'ALREADY_BOOKED',
            message: 'Ride is already booked',
          },
          timestamp: new Date(),
        });
        return;
      }

      // Calculate final price based on pool
      let finalPrice = ride.estimatedPrice || 0;
      let poolId = ride.poolId;

      if (ride.poolId) {
        const pool = await Pool.findById(ride.poolId);
        if (pool) {
          const poolSize = pool.rideIds.length;
          const pendingRidesCount = await Ride.countDocuments({ status: RideStatus.PENDING });
          const availablePoolsCount = await Pool.countDocuments({ status: PoolStatus.OPEN });
          const currentDemand = await PricingEngine.calculateDemand(
            pendingRidesCount,
            availablePoolsCount
          );

          finalPrice = PricingEngine.calculatePrice({
            baseDistance: ride.directDistance,
            currentDemand,
            isPeakHour: PricingEngine.isPeakHour(ride.requestedTime),
            poolSize,
          });
        }
      }

      // Create booking
      const booking = new Booking({
        userId,
        rideId,
        poolId,
        status: BookingStatus.CONFIRMED,
        price: finalPrice,
      });

      await booking.save();

      // Update ride status
      await Ride.findByIdAndUpdate(rideId, {
        status: RideStatus.CONFIRMED,
        finalPrice,
      });

      logger.info(`Booking created: ${booking._id} for ride ${rideId}`);

      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        data: {
          bookingId: booking._id,
          price: finalPrice,
          poolId,
          status: booking.status,
        },
        timestamp: new Date(),
      });
    } catch (error: any) {
      logger.error('Error creating booking:', error);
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
   * Cancel a booking
   * DELETE /api/v1/bookings/:id
   */
  static async cancelBooking(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { userId } = req.body;

      if (!mongoose.isValidObjectId(id)) {
        res.status(HTTP_STATUS.BAD_REQUEST).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'Invalid booking ID format',
          },
          timestamp: new Date(),
        });
        return;
      }

      const booking = await Booking.findById(id);
      if (!booking) {
        res.status(HTTP_STATUS.NOT_FOUND).json({
          success: false,
          error: {
            code: 'BOOKING_NOT_FOUND',
            message: 'Booking not found',
          },
          timestamp: new Date(),
        });
        return;
      }

      // Verify ownership
      if (booking.userId.toString() !== userId) {
        res.status(HTTP_STATUS.BAD_REQUEST).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Not authorized to cancel this booking',
          },
          timestamp: new Date(),
        });
        return;
      }

      // Update booking status
      booking.status = BookingStatus.CANCELLED;
      await booking.save();

      // Update ride status
      const ride = await Ride.findById(booking.rideId);
      if (ride) {
        ride.status = RideStatus.CANCELLED;
        await ride.save();

        // Release pool capacity if in pool
        if (booking.poolId) {
          const totalLuggageUnits = ride.luggage.reduce(
      (sum: number, size: string) => sum + (LUGGAGE_UNITS[size as LuggageSize] || 0),
      0
    );

          await Pool.findByIdAndUpdate(booking.poolId, {
            $pull: { rideIds: booking.rideId },
            $inc: {
              availableSeats: ride.passengerCount,
              availableLuggageUnits: totalLuggageUnits,
            },
          });
        }
      }

      logger.info(`Booking cancelled: ${booking._id}`);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        data: {
          bookingId: booking._id,
          status: booking.status,
        },
        timestamp: new Date(),
      });
    } catch (error: any) {
      logger.error('Error cancelling booking:', error);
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
