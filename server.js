require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const connectDB = require('./config/database');
const { errorHandler, notFound } = require('./middlewares/errorHandler');
const { configureHelmet, requestLogger } = require('./middlewares/security');
const ApiResponse = require('./utils/response');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');

// Import routes
const userRoutes = require('./routes/user');
const postRoutes = require('./routes/post');
const usersRoutes = require('./routes/users');
const followRoutes = require('./routes/follow');
const interactionRoutes = require('./routes/interactions');

/**
 * Validate required environment variables before anything else
 */
const validateEnv = () => {
  const required = ['MONGO_URI', 'SECRET'];
  const missing = required.filter(key => !process.env[key]);
  if (missing.length > 0) {
    console.error(`❌ Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
};

/**
 * Initialize Express application
 */
const app = express();

/**
 * Trust proxy — important for rate limiting and getting correct IP addresses
 */
app.set('trust proxy', 1);

/**
 * Security Middleware — helmet sets 15+ security headers
 */
app.use(configureHelmet());

/**
 * CORS Middleware — using cors package for reliability
 */
app.use(cors({
  origin: process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(',').map(origin => origin.trim())
    : '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

/**
 * Body Parser Middleware
 */
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

/**
 * Request ID Middleware — assigns unique ID for request tracing
 */
app.use((req, res, next) => {
  req.id = require('crypto').randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
});

/**
 * Request Logging — development only
 */
if (process.env.NODE_ENV !== 'production') {
  app.use(requestLogger);
}

/**
 * Database Initialization for Serverless
 * Ensures database is connected before handling requests
 */
let dbConnected = false;
let dbPromise = null;

const ensureDbConnected = async () => {
  if (dbConnected) return;
  if (dbPromise) return dbPromise;

  dbPromise = (async () => {
    try {
      await connectDB();
      const { initGridFS } = require('./config/gridfs');
      initGridFS();
      dbConnected = true;
    } catch (error) {
      dbPromise = null;
      throw error;
    }
  })();

  return dbPromise;
};

// Middleware: Ensure DB is ready before handling requests
app.use(async (req, res, next) => {
  try {
    await ensureDbConnected();
    next();
  } catch (error) {
    ApiResponse.error(res, 'Service temporarily unavailable. Database connection failed.', 503);
  }
});

/**
 * Root Endpoint
 */
app.get('/', (req, res) => {
  ApiResponse.success(res, {
    name: 'Social Backend API',
    version: '2.0.0',
    endpoints: {
      health: '/health',
      docs: '/docs',
      auth: '/api/user',
      users: '/api/users',
      posts: '/api/posts',
    },
  }, 'Social Backend API');
});

/**
 * Health Check Endpoint — includes database connectivity status
 */
app.get('/health', async (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

  ApiResponse.success(res, {
    server: 'running',
    database: dbStatus[dbState] || 'unknown',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  }, 'Health check');
});

/**
 * Swagger API Documentation — accessible at /docs
 */
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Social API Docs',
}));
app.get('/docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

/**
 * API Routes
 */
app.use('/api/user', userRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/users', followRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/posts', interactionRoutes);

/**
 * 404 Handler — Must be after all routes
 */
app.use(notFound);

/**
 * Global Error Handler — Must be last
 */
app.use(errorHandler);

/**
 * Start Server (standalone mode — not Vercel)
 */
const PORT = process.env.PORT || 4000;

const startServer = async () => {
  // Validate environment before starting
  validateEnv();

  try {
    await connectDB();
    dbConnected = true;

    const { initGridFS } = require('./config/gridfs');
    initGridFS();

    const server = app.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════╗
║   Server running on port ${PORT}        ║
║   Environment: ${(process.env.NODE_ENV || 'development').padEnd(19)}║
║   Database: Connected                 ║
║   GridFS: Initialized                 ║
╚═══════════════════════════════════════╝
      `);
    });

    // Centralized graceful shutdown
    const gracefulShutdown = async (signal) => {
      console.log(`\n${signal} received. Starting graceful shutdown...`);

      server.close(async () => {
        try {
          await mongoose.connection.close();
          console.log('MongoDB connection closed');
        } catch (error) {
          console.error('Error closing MongoDB connection');
        }
        process.exit(0);
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

// Only start server if running locally (not in Vercel)
if (require.main === module) {
  startServer();
}

module.exports = app;
