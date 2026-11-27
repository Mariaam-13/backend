const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { env } = require('../config/env');

/**
 * Requires `Authorization: Bearer <token>`.
 * On success attaches:
 *   req.user   -> the authenticated User document (password excluded)
 *   req.userId -> the authenticated user's id as a string
 */
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    throw new ApiError(
      401,
      'Authentication required. Send the JWT as "Authorization: Bearer <token>".'
    );
  }

  const token = header.slice('Bearer '.length).trim();

  if (!token) {
    throw new ApiError(401, 'Authentication required. The Bearer token is empty.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Your session has expired. Please log in again.');
    }
    throw new ApiError(401, 'Invalid authentication token.');
  }

  if (!decoded.id || !mongoose.isValidObjectId(decoded.id)) {
    throw new ApiError(401, 'Invalid authentication token payload.');
  }

  const user = await User.findById(decoded.id);

  if (!user) {
    throw new ApiError(401, 'The user belonging to this token no longer exists.');
  }

  req.user = user;
  req.userId = user._id.toString();

  return next();
});

module.exports = { protect };
