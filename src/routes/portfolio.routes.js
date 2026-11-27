const express = require('express');
const {
  createPortfolio,
  getMyPortfolio,
  updateMyPortfolio,
  deleteMyPortfolio,
  getPublicPortfolio,
} = require('../controllers/portfolio.controller');
const {
  createPortfolioRules,
  updatePortfolioRules,
  ensurePortfolioUpdatePayload,
} = require('../validators/portfolio.validator');
const validate = require('../middleware/validate.middleware');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

// /me routes must be declared before /:id so "me" is never parsed as an id.
router.post('/', protect, createPortfolioRules, validate, createPortfolio);
router.get('/me', protect, getMyPortfolio);
router.put('/me', protect, ensurePortfolioUpdatePayload, updatePortfolioRules, validate, updateMyPortfolio);
router.delete('/me', protect, deleteMyPortfolio);

// Public portfolio - no authentication required.
router.get('/:id', getPublicPortfolio);

module.exports = router;
