import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import path from 'path';
import config from './config';
import { connectDatabase } from './config/database';
import { errorHandler } from './middleware/errorHandler';
import { userRateLimiter, globalRateLimiter } from './middleware/rateLimiter';
import logger from './utils/logger';

// Import routes
import usersRouter from './routes/users';
import ridesRouter from './routes/rides';
import bookingsRouter from './routes/bookings';
import poolsRouter from './routes/pools';

// Import for periodic matching
import PoolMatcher from './algorithms/PoolMatcher';

const app: Application = express();

// Middleware
app.use(helmet()); // Security headers
app.use(cors()); // CORS
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use(globalRateLimiter);

// Swagger UI
const swaggerDocument = YAML.load(path.join(__dirname, '..', 'docs', 'swagger.yaml'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'AirPool API Docs',
}));

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'healthy',
      timestamp: new Date(),
    },
  });
});

// API Routes
app.use('/api/v1/users', userRateLimiter, usersRouter);
app.use('/api/v1/rides', userRateLimiter, ridesRouter);
app.use('/api/v1/bookings', userRateLimiter, bookingsRouter);
app.use('/api/v1/pools', userRateLimiter, poolsRouter);

// 404 handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
    timestamp: new Date(),
  });
});

// Error handler (must be last)
app.use(errorHandler);

// Start server
const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();

    // Start periodic matching
    setInterval(async () => {
      try {
        await PoolMatcher.matchRides();
      } catch (error) {
        logger.error('Error in periodic matching:', error);
      }
    }, config.matchingIntervalMs);

    // Start HTTP server
    const server = app.listen(config.port, () => {
      logger.info(`Server started on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
      logger.info(`Health check: http://localhost:${config.port}/health`);
      logger.info(`API Docs: http://localhost:${config.port}/api-docs`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM signal received: closing HTTP server');
      server.close(() => {
        logger.info('HTTP server closed');
      });
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT signal received: closing HTTP server');
      server.close(() => {
        logger.info('HTTP server closed');
        process.exit(0);
      });
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Start the server
startServer();

export default app;
