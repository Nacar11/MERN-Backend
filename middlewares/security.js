const helmet = require('helmet');
const { RATE_LIMIT } = require('../config/constants');

/**
 * Request rate limiter — in-memory, per-IP
 * Best for single-instance deployments and local dev.
 * For Vercel serverless, consider Upstash Redis store.
 * @param {number} maxRequests - Max requests per window
 * @param {number} windowMs - Window duration in milliseconds
 */
const createRateLimiter = (maxRequests = RATE_LIMIT.WINDOW_MAX_REQUESTS, windowMs = RATE_LIMIT.WINDOW_MS) => {
  const requests = new Map();

  // Cleanup stale entries every minute
  setInterval(() => {
    const now = Date.now();
    for (const [key, data] of requests) {
      if (now - data.startTime > windowMs) {
        requests.delete(key);
      }
    }
  }, 60000);

  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowData = requests.get(ip);

    if (!windowData || now - windowData.startTime > windowMs) {
      requests.set(ip, { count: 1, startTime: now });
      return next();
    }

    if (windowData.count >= maxRequests) {
      return res.status(429).json({
        status: 'error',
        message: 'Too many requests, please try again later',
      });
    }

    windowData.count++;
    next();
  };
};

/**
 * Configure helmet security headers
 * Returns helmet middleware with Social-specific settings
 */
const configureHelmet = () => {
  return helmet({
    contentSecurityPolicy: false, // Disabled — we serve images via GridFS
    crossOriginEmbedderPolicy: false, // Allow image embedding from API
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow frontend to load images
  });
};

/**
 * Request logger — development only
 * Logs method, URL, status code, and response time as structured JSON
 */
const requestLogger = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const log = {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${Date.now() - start}ms`,
      ip: req.ip,
      timestamp: new Date().toISOString(),
    };

    if (process.env.NODE_ENV !== 'production') {
      console.log(JSON.stringify(log));
    }
  });

  next();
};

module.exports = {
  configureHelmet,
  createRateLimiter,
  requestLogger,
};
