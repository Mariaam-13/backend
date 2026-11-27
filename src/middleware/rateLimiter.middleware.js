const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');

/**
 * Basic brute-force protection for register/login. Disabled while testing so
 * the suite can make many requests without hitting the limit.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

module.exports = { authLimiter };
