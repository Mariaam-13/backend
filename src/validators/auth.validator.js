
const { body } = require('express-validator');

const registerRules = [
  body('fullName')
    .exists({ values: 'falsy' })
    .withMessage('Full name is required')
    .bail()
    .isString()
    .withMessage('Full name must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters'),

  body('email')
    .exists({ values: 'falsy' })
    .withMessage('Email is required')
    .bail()
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('password')
    .exists({ values: 'falsy' })
    .withMessage('Password is required')
    .bail()
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('Password must be between 8 and 72 characters'),
];

const loginRules = [
  body('email')
    .exists({ values: 'falsy' })
    .withMessage('Email is required')
    .bail()
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('password')
    .exists({ values: 'falsy' })
    .withMessage('Password is required')
    .bail()
    .isString()
    .withMessage('Password must be a string'),
];

// Update account name
const updateNameRules = [
  body('fullName')
    .exists({ values: 'falsy' })
    .withMessage('Full name is required')
    .bail()
    .isString()
    .withMessage('Full name must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters'),
];

// Change account password
const changePasswordRules = [
  body('currentPassword')
    .exists({ values: 'falsy' })
    .withMessage('Current password is required')
    .bail()
    .isString()
    .withMessage('Current password must be a string'),

  body('newPassword')
    .exists({ values: 'falsy' })
    .withMessage('New password is required')
    .bail()
    .isString()
    .withMessage('New password must be a string')
    .bail()
    .isLength({ min: 8, max: 72 })
    .withMessage('New password must be between 8 and 72 characters')
    .bail()
    .custom((value, { req }) => {
      if (value === req.body.currentPassword) {
        throw new Error(
          'New password must be different from current password'
        );
      }
      return true;
    }),
];

module.exports = {
  registerRules,
  loginRules,
  updateNameRules,
  changePasswordRules,
};
