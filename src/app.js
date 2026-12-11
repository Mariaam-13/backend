const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { env } = require('./config/env');
const { corsOptions } = require('./config/cors');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error.middleware');

const app = express();

// Behind a single reverse proxy (Render, Heroku, Nginx), trust its forwarded
// client IP so rate limiting works. Do not trust forwarding headers in local
// development, where they could be spoofed.
if (env.nodeEnv === 'production') {
  app.set('trust proxy', 1);
}

app.use(
  helmet({
    // Allow the React app to load uploaded images from another origin.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors(corsOptions));

// JSON body parsing with a sane limit (images go through multipart uploads).
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// Serve uploaded images: http://localhost:5000/uploads/<filename>


// Make sure MongoDB is connected before any API route runs (needed on Vercel,
// where there is no server.js to connect at startup). /api/health is skipped
// so it can always report the real database state.
let dbPromise = null;
app.use(async (req, res, next) => {
  if (req.path === '/api/health' || req.path === '/') return next();
  if (mongoose.connection.readyState === 1) return next();
  try {
    if (!dbPromise) {
      dbPromise = connectDB().catch((error) => {
        dbPromise = null;
        throw error;
      });
    }
    await dbPromise;
    return next();
  } catch (error) {
    console.error('[db] Connection failed:', error.message);
    return res.status(503).json({ success: false, message: 'Database connection failed' });
  }
});

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'PortfolioGenie API',
    data: {
      version: '1.0.0',
      documentation: 'See README.md and API_DOCUMENTATION.md',
      health: '/api/health',
    },
  });
});

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;