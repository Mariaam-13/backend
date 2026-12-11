const pick = require('./pick');

// Top-level fields a client is allowed to set. `user`, `_id`, timestamps and
// any other field are ignored, so ownership can never be changed by a payload.
const PORTFOLIO_FIELDS = [
  'fullName',
  'title',
  'headline',
  'about',
  'profileImage',
  'skills',
  'projects',
  'experience',
  'education',
  'socialLinks',
];

const sanitizePortfolioPayload = (payload) => pick(payload, PORTFOLIO_FIELDS);

module.exports = { PORTFOLIO_FIELDS, sanitizePortfolioPayload };
