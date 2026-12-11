
const { assertEnv } = require('../src/config/env');
const { connectDB } = require('../src/config/db');
const app = require('../src/app');

let dbPromise;

module.exports = async (req, res) => {
  try {
    assertEnv();

    if (!dbPromise) {
      dbPromise = connectDB().catch((error) => {
        dbPromise = null;
        throw error;
      });
    }

    await dbPromise;
    return app(req, res);
  } catch (error) {
    console.error('[api] Request failed:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
    