import { Router } from 'express';
import { PoolController } from '../controllers/PoolController';
import { validateQuery, getAvailablePoolsSchema } from '../middleware/validation';

const router = Router();

/**
 * @route   GET /api/v1/pools/available
 * @desc    Get available pools near a location
 * @access  Public
 */
router.get('/available', validateQuery(getAvailablePoolsSchema), PoolController.getAvailablePools);

/**
 * @route   POST /api/v1/pools/match
 * @desc    Manually trigger the matching algorithm
 * @access  Public (should be admin in production)
 */
router.post('/match', PoolController.triggerMatching);

export default router;
