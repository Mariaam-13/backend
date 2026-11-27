const authService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const register = asyncHandler(async (req, res) => {
  const { fullName, email, password } = req.body;
  const { user, token } = await authService.registerUser({ fullName, email, password });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account created successfully',
    data: { user, token },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token } = await authService.loginUser({ email, password });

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

module.exports = { register, login, getMe };
