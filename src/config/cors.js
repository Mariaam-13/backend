const { env } = require('./env');
const ApiError = require('../utils/ApiError');

const allowedOrigins = [
  ...env.clientUrl.split(','),
  'https://portfolio-genie-two.vercel.app',
]
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    // Requests without an Origin header (Postman, curl, server-to-server) are allowed.
    if (!origin) return callback(null, true);

    const normalized = origin.replace(/\/$/, '');
    if (allowedOrigins.includes('*') || allowedOrigins.includes(normalized)) {
      return callback(null, true);
    }

    return callback(new ApiError(403, `Origin ${origin} is not allowed by CORS. Add it to CLIENT_URL.`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: [],
  maxAge: 86400,
};

module.exports = { corsOptions, allowedOrigins };
