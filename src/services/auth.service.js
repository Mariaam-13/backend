
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const generateToken = require('../utils/generateToken');

/**
 * Creates an account and returns { user, token }.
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
 * Verifies login credentials.
 */
const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail })
    .select('+password');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await user.comparePassword(password);

  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  user.password = undefined;

  return { user, token: generateToken(user) };
};

/**
 * Gets the authenticated user's account information.
 */
const getCurrentUser = async (userId) => {
  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return user;
};

/**
 * Updates the authenticated user's full name.
 */
const updateUserName = async (userId, fullName) => {
  const user = await User.findById(userId);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  user.fullName = fullName;
  await user.save();

  return user;
};

/**
 * Changes the authenticated user's password.
 */
const changeUserPassword = async (
  userId,
  currentPassword,
  newPassword
) => {
  const user = await User.findById(userId).select('+password');

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  // Verify the current password.
  const isMatch = await user.comparePassword(currentPassword);

  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  // Prevent reusing the current password.
  const isSamePassword = await user.comparePassword(newPassword);

  if (isSamePassword) {
    throw new ApiError(
      400,
      'New password must be different from current password'
    );
  }

  // The User model's pre-save middleware hashes the new password.
  user.password = newPassword;

  await user.save();
};

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  updateUserName,
  changeUserPassword,
};
