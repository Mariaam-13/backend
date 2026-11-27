const mongoose = require('mongoose');
const { env } = require('./env');

/**
 * Connects to MongoDB. Throws on failure so the caller can decide whether to
 * exit the process (server.js) or surface the error (tests/scripts).
 */
const connectDB = async (uri = env.mongoUri) => {
  if (!uri) {
    throw new Error('MONGO_URI is not set. Add it to backend/.env (see .env.example).');
  }

  mongoose.set('strictQuery', true);

  const connection = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  // eslint-disable-next-line no-console
  console.log(`[db] MongoDB connected: ${connection.connection.host}/${connection.connection.name}`);

  mongoose.connection.on('error', (error) => {
    // eslint-disable-next-line no-console
    console.error('[db] MongoDB connection error:', error.message);
  });

  mongoose.connection.on('disconnected', () => {
    // eslint-disable-next-line no-console
    console.warn('[db] MongoDB disconnected.');
  });

  return connection;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = { connectDB, disconnectDB };
