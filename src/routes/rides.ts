import { Router } from 'express';
import { RideController } from '../controllers/RideController';
import { validate, createRideSchema } from '../middleware/validation';

const router = Router();

/**
 * @route   POST /api/v1/rides
 * @desc    Create a new ride request
 * @access  Public
 */
router.post('/', validate(createRideSchema), RideController.createRide);

/**
 * @route   GET /api/v1/rides/:id
 * @desc    Get ride details by ID
 * @access  Public
 */
router.get('/:id', RideController.getRide);

export default router;
