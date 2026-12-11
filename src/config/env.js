const path = require('path');
const dotenv = require('dotenv');

// Load backend/.env regardless of the directory the process was started from.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toPositiveInt(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // CLIENT_URL may contain several comma-separated origins.
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  bcryptSaltRounds: toPositiveInt(process.env.BCRYPT_SALT_ROUNDS, 12),
  maxUploadSizeMb: toPositiveInt(process.env.MAX_UPLOAD_SIZE_MB, 5),

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',

};

/**
 * Fails fast with a readable message when critical configuration is missing.
 * Called from server.js (not at import time) so tests and scripts can set
 * environment variables first.
 */
const assertEnv = () => {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
        'Copy .env.example to .env and fill in the values.'
    );
  }

  if (env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long. Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"');
  }

  if (env.nodeEnv === 'production' && env.clientUrl.includes('localhost')) {
    // eslint-disable-next-line no-console
    console.warn('[config] CLIENT_URL still points at localhost while NODE_ENV=production.');
  }

  const missingCloudinary = [
    'CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
  ].filter((key) => !process.env[key]);
  
  if (missingCloudinary.length > 0) {
    // Only image uploads need Cloudinary; do not block login/register.
    // eslint-disable-next-line no-console
    console.warn(`[config] Missing Cloudinary variables: ${missingCloudinary.join(', ')}`);
  }
};

module.exports = { env, assertEnv };