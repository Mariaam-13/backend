const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const generateToken = require('../utils/generateToken');

/**
 * Creates an account and returns { user, token }.
 * The unique index on email is the final guard against races; duplicate-key
 * errors are converted to 409 by the error middleware.
 */
const registerUser = async ({ fullName, email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const exists = await User.exists({ email: normalizedEmail });
  if (exists) {
    const message = 'An account with this email already exists';
    throw new ApiError(409, message, [{ field: 'email', message }]);
  }

  const user = await User.create({
    fullName,
    email: normalizedEmail,
    password,
  });

  return { user, token: generateToken(user) };
};

/**
 * Verifies credentials. The same generic message is used for unknown emails
 * and wrong passwords so the endpoint does not reveal which accounts exist.
 */
const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  // Remove the hash from the in-memory document before it is serialized.
  user.password = undefined;

  return { user, token: generateToken(user) };
};

const getCurrentUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return user;
};

module.exports = { registerUser, loginUser, getCurrentUser };
