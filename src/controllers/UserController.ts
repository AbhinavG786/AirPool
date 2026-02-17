import { Request, Response } from 'express';
import User from '../models/User';
import { HTTP_STATUS } from '../config/constants';
import logger from '../utils/logger';

export class UserController {
  /**
   * Create a new user
   * POST /api/v1/users
   */
  static async createUser(req: Request, res: Response): Promise<void> {
    try {
      const { name, email, phone } = req.body;

      // Check if email already exists
      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        res.status(HTTP_STATUS.CONFLICT).json({
          success: false,
          error: {
            code: 'EMAIL_EXISTS',
            message: 'A user with this email already exists',
          },
          timestamp: new Date(),
        });
        return;
      }

      const user = new User({ name, email, phone });
      await user.save();

      logger.info(`User created: ${user._id}`);

      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        data: {
          userId: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
        },
        timestamp: new Date(),
      });
    } catch (error: any) {
      logger.error('Error creating user:', error);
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
