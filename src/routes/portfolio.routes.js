const express = require('express');

const {
  createPortfolio,
  getMyPortfolios,
  updatePortfolio,
  deletePortfolio,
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

// Create a new portfolio
router.post(
  '/',
  protect,
  createPortfolioRules,
  validate,
  createPortfolio
);

// Get all portfolios belonging to the logged-in user
router.get('/my', protect, getMyPortfolios);

// Update a specific portfolio
router.put(
  '/:id',
  protect,
  ensurePortfolioUpdatePayload,
  updatePortfolioRules,
  validate,
  updatePortfolio
);

// Delete a specific portfolio
router.delete('/:id', protect, deletePortfolio);

// Get a public portfolio
router.get('/:id', getPublicPortfolio);

module.exports = router;