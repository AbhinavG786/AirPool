import { Router } from 'express';
import { BookingController } from '../controllers/BookingController';
import { validate, createBookingSchema, cancelBookingSchema } from '../middleware/validation';

const router = Router();

/**
 * @route   POST /api/v1/bookings
 * @desc    Create a new booking
 * @access  Public
 */
router.post('/', validate(createBookingSchema), BookingController.createBooking);

/**
 * @route   DELETE /api/v1/bookings/:id
 * @desc    Cancel a booking
 * @access  Public
 */
router.delete('/:id', validate(cancelBookingSchema), BookingController.cancelBooking);

export default router;
