const { body } = require('express-validator');
const isValidUrl = require('../utils/isValidUrl');
const ApiError = require('../utils/ApiError');
const { PORTFOLIO_FIELDS } = require('../utils/portfolioPayload');

/**
 * Reusable string rule. Optional fields allow empty strings unless min > 0,
 * which is how a required title is protected from being blanked out on update.
 */
const stringField = (path, label, { required = false, min = 0, max = 120 } = {}) => {
  let chain = body(path);

  if (required) {
    chain = chain
      .exists({ values: 'falsy' })
      .withMessage(`${label} is required`)
      .bail();
  } else {
    chain = chain.optional();
  }

  return chain
    .isString()
    .withMessage(`${label} must be a string`)
    .bail()
    .trim()
    .isLength({ min, max })
    .withMessage(`${label} must be between ${min} and ${max} characters`);
};

const optionalUrl = (path, label) =>
  body(path)
    .optional({ values: 'falsy' })
    .isString()
    .withMessage(`${label} must be a string`)
    .bail()
    .trim()
    .custom(isValidUrl)
    .withMessage(`${label} must be a valid URL starting with http:// or https://`);

const optionalDate = (path, label) =>
  body(path)
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage(`${label} must be a valid ISO 8601 date, e.g. 2024-05-01`)
    .toDate();

const optionalStringArray = (path, label, max = 60) => [
  body(path).optional().isArray().withMessage(`${label} must be an array`),
  body(`${path}.*`)
    .optional()
    .isString()
    .withMessage(`Each ${label.toLowerCase()} entry must be a string`)
    .bail()
    .trim()
    .isLength({ min: 1, max })
    .withMessage(`Each ${label.toLowerCase()} entry must be between 1 and ${max} characters`),
];

/**
 * Builds the create rules (required core fields) or the update rules
 * (everything optional, but validated when present).
 */
const buildPortfolioRules = ({ partial }) => {
  const required = !partial;

  return [
    stringField('fullName', 'Full name', { required, min: 1, max: 120 }),
    stringField('title', 'Portfolio title', { required, min: 1, max: 120 }),
    stringField('headline', 'Headline', { max: 160 }),
    stringField('about', 'About', { max: 5000 }),
    optionalUrl('profileImage', 'Profile image URL'),

    ...optionalStringArray('skills', 'Skills', 60),

    body('projects').optional().isArray().withMessage('Projects must be an array'),
    body('projects.*').optional().isObject().withMessage('Each project must be an object'),

    stringField('projects.*.title', 'Project title', { required: true, min: 1, max: 120 }),
    stringField('projects.*.description', 'Project description', { required: true, min: 1, max: 2000 }),
    ...optionalStringArray('projects.*.technologies', 'Technologies', 40),
    optionalUrl('projects.*.githubUrl', 'Project GitHub URL'),
    optionalUrl('projects.*.liveUrl', 'Project live URL'),
    optionalUrl('projects.*.image', 'Project image URL'),

    body('experience').optional().isArray().withMessage('Experience must be an array'),
    body('experience.*').optional().isObject().withMessage('Each experience entry must be an object'),

    stringField('experience.*.company', 'Company', { required: true, min: 1, max: 120 }),
    stringField('experience.*.position', 'Position', { required: true, min: 1, max: 120 }),
    stringField('experience.*.description', 'Experience description', { max: 2000 }),
    optionalDate('experience.*.startDate', 'Experience start date'),
    optionalDate('experience.*.endDate', 'Experience end date'),

    body('education').optional().isArray().withMessage('Education must be an array'),
    body('education.*').optional().isObject().withMessage('Each education entry must be an object'),

    stringField('education.*.institution', 'Institution', { required: true, min: 1, max: 160 }),
    stringField('education.*.degree', 'Degree', { required: true, min: 1, max: 120 }),
    stringField('education.*.field', 'Field of study', { max: 120 }),
    optionalDate('education.*.startDate', 'Education start date'),
    optionalDate('education.*.endDate', 'Education end date'),

    body('socialLinks').optional().isObject().withMessage('socialLinks must be an object'),
    optionalUrl('socialLinks.github', 'GitHub URL'),
    optionalUrl('socialLinks.linkedin', 'LinkedIn URL'),
    optionalUrl('socialLinks.website', 'Website URL'),
  ];
};

const createPortfolioRules = buildPortfolioRules({ partial: false });
const updatePortfolioRules = buildPortfolioRules({ partial: true });

/** Rejects a PUT with an empty/irrelevant body before touching the database. */
const ensurePortfolioUpdatePayload = (req, res, next) => {
  const provided = PORTFOLIO_FIELDS.filter((field) => req.body[field] !== undefined);

  if (provided.length === 0) {
    return next(
      new ApiError(
        400,
        `No updatable fields provided. Allowed fields: ${PORTFOLIO_FIELDS.join(', ')}`
      )
    );
  }

  return next();
};

module.exports = {
  createPortfolioRules,
  updatePortfolioRules,
  ensurePortfolioUpdatePayload,
};
