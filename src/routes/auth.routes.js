
const express = require('express');

const {
  register,
  login,
  getMe,
  updateName,
  changePassword,
} = require('../controllers/auth.controller');

const {
  registerRules,
  loginRules,
  updateNameRules,
  changePasswordRules,
} = require('../validators/auth.validator');

const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');
const { authLimiter } = require('../middleware/rateLimiter.middleware');

const router = express.Router();

router.post('/register', authLimiter, registerRules, validate, register);

router.post('/login', authLimiter, loginRules, validate, login);

router.get('/me', protect, getMe);

router.patch('/me', protect, updateNameRules, validate, updateName);

router.patch(
  '/change-password',
  protect,
  changePasswordRules,
  validate,
  changePassword
);

module.exports = router;
