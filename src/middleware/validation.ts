import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';
import { HTTP_STATUS, ERROR_CODES } from '../config/constants';
import { LuggageSize } from '../types';

const locationSchema = Joi.object({
  latitude: Joi.number().min(-90).max(90).required(),
  longitude: Joi.number().min(-180).max(180).required(),
  address: Joi.string().required(),
});

export const createRideSchema = Joi.object({
  userId: Joi.string().required(),
  passengerCount: Joi.number().integer().min(1).max(4).required(),
  luggage: Joi.array()
    .items(Joi.string().valid(...Object.values(LuggageSize)))
    .optional()
    .default([]),
  pickupLocation: locationSchema.required(),
  dropoffLocation: locationSchema.required(),
  requestedTime: Joi.date().iso().min('now').required(),
});

export const createBookingSchema = Joi.object({
  userId: Joi.string().required(),
  rideId: Joi.string().required(),
});

export const cancelBookingSchema = Joi.object({
  userId: Joi.string().required(),
});

export const createUserSchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().trim().min(10).max(15).required(),
});

export const getAvailablePoolsSchema = Joi.object({
  latitude: Joi.number().min(-90).max(90).required(),
  longitude: Joi.number().min(-180).max(180).required(),
  radiusKm: Joi.number().min(0.1).max(50).optional().default(5),
});

/**
 * Generic validation middleware factory
 */
export const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Validation failed',
          details: errors,
        },
      });
    }

    next();
  };
};

/**
 * Validation middleware for GET endpoints (validates req.query)
 */
export const validateQuery = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      convert: true, // Convert string query params to correct types
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
      }));

      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Validation failed',
          details: errors,
        },
      });
    }

    // Replace query with validated/converted values
    req.query = value;
    next();
  };
};

