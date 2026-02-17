import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { validate, createUserSchema } from '../middleware/validation';

const router = Router();

/**
 * @route   POST /api/v1/users
 * @desc    Create a new user
 * @access  Public
 */
router.post('/', validate(createUserSchema), UserController.createUser);

export default router;
