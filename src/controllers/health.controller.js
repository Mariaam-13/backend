const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const STATE_NAMES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const healthCheck = asyncHandler(async (req, res) => {
  const dbState = mongoose.connection.readyState;

  return sendSuccess(res, {
    statusCode: 200,
    message: 'PortfolioGenie API is running',
    data: {
      status: 'ok',
      environment: process.env.NODE_ENV || 'development',
      uptimeSeconds: Math.round(process.uptime()),
      database: STATE_NAMES[dbState] || 'unknown',
      timestamp: new Date().toISOString(),
    },
  });
});

module.exports = { healthCheck };
