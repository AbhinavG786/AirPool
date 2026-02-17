import rateLimit from 'express-rate-limit';
import config from '../config';

/**
 * Rate limiter for individual users
 * 100 requests per user per minute
 */
export const userRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMaxRequests,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this user. Please try again later.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Key based on user ID or IP
  keyGenerator: (req) => {
    return req.body?.userId || req.ip || 'anonymous';
  },
});

/**
 * Global rate limiter
 * 10,000 requests per minute across all users
 */
export const globalRateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.globalRateLimit,
  message: {
    success: false,
    error: {
      code: 'SYSTEM_OVERLOAD',
      message: 'System is experiencing high load. Please try again later.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});
