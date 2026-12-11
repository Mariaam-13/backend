
const authService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const register = asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;

  const { user, token } = await authService.registerUser({
    fullName,
    email,
    password,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account created successfully',
    data: { user, token },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const { user, token } = await authService.loginUser({
    email,
    password,
  });

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Logged in successfully',
    data: { user, token },
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.userId);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Current user retrieved successfully',
    data: { user },
  });
});

// Update account name
const updateName = asyncHandler(async (req, res) => {
  const { fullName } = req.body;

  const user = await authService.updateUserName(
    req.userId,
    fullName
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Name updated successfully',
    data: { user },
  });
});

// Change account password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  await authService.changeUserPassword(
    req.userId,
    currentPassword,
    newPassword
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Password changed successfully',
    data: null,
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateName,
  changePassword,
};
