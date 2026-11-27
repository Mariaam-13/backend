const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

/**
 * Signs a JWT containing only the user id. Accepts either a User document or
 * an id. Never put secrets or the password hash in the payload - JWT payloads
 * are base64 encoded, not encrypted.
 */
const generateToken = (user) => {
  const userId = user && user._id ? user._id : user;

  return jwt.sign({ id: userId.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
};

module.exports = generateToken;
