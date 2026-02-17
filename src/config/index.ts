import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),

  // Database
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/airpool',

  // Pool Constraints
  maxPoolSize: parseInt(process.env.MAX_POOL_SIZE || '4', 10),
  maxLuggageUnits: parseInt(process.env.MAX_LUGGAGE_UNITS || '6', 10),
  maxDetourTolerance: parseFloat(process.env.MAX_DETOUR_TOLERANCE || '0.30'),
  matchingIntervalMs: parseInt(process.env.MATCHING_INTERVAL_MS || '30000', 10),

  // Rate Limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  globalRateLimit: parseInt(process.env.GLOBAL_RATE_LIMIT || '10000', 10),

  // Pricing
  baseRatePerKm: parseFloat(process.env.BASE_RATE_PER_KM || '2.5'),
  peakHourMultiplier: parseFloat(process.env.PEAK_HOUR_MULTIPLIER || '1.3'),
  poolDiscountPerPerson: parseFloat(process.env.POOL_DISCOUNT_PER_PERSON || '0.15'),
  maxDemandMultiplier: parseFloat(process.env.MAX_DEMAND_MULTIPLIER || '0.5'),

  // Concurrency
  maxRetryAttempts: parseInt(process.env.MAX_RETRY_ATTEMPTS || '3', 10),
  initialRetryDelayMs: parseInt(process.env.INITIAL_RETRY_DELAY_MS || '100', 10),
};

export default config;
