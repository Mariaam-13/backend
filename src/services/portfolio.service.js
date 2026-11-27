const mongoose = require('mongoose');
const Portfolio = require('../models/Portfolio');
const ApiError = require('../utils/ApiError');
const { sanitizePortfolioPayload } = require('../utils/portfolioPayload');

const NOT_FOUND_MESSAGE = 'Portfolio not found. Create one first with POST /api/portfolios.';

const assertValidPortfolioId = (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, 'Invalid portfolio id');
  }
};

/**
 * Creates the authenticated user's portfolio. `userId` always comes from the
 * JWT middleware, never from the request body.
 */
const createPortfolio = async (userId, payload) => {
  const existing = await Portfolio.findOne({ user: userId });
  if (existing) {
    throw new ApiError(
      409,
      'You already have a portfolio. Use PUT /api/portfolios/me to update it.'
    );
  }

  const portfolio = await Portfolio.create({
    ...sanitizePortfolioPayload(payload),
    user: userId,
  });

  return portfolio;
};

const getMyPortfolio = async (userId) => {
  const portfolio = await Portfolio.findOne({ user: userId });
  if (!portfolio) {
    throw new ApiError(404, NOT_FOUND_MESSAGE);
  }
  return portfolio;
};

const updateMyPortfolio = async (userId, payload) => {
  const portfolio = await Portfolio.findOne({ user: userId });
  if (!portfolio) {
    throw new ApiError(404, NOT_FOUND_MESSAGE);
  }

  // set() + save() runs full schema validation on the merged document.
  portfolio.set(sanitizePortfolioPayload(payload));
  await portfolio.save();

  return portfolio;
};

const deleteMyPortfolio = async (userId) => {
  const portfolio = await Portfolio.findOneAndDelete({ user: userId });
  if (!portfolio) {
    throw new ApiError(404, NOT_FOUND_MESSAGE);
  }
  return { id: portfolio._id.toString() };
};

/**
 * Public view: the owner is populated with public fields only. Email and any
 * other account data are never selected.
 */
const getPublicPortfolio = async (portfolioId) => {
  assertValidPortfolioId(portfolioId);

  const portfolio = await Portfolio.findById(portfolioId).populate({
    path: 'user',
    select: 'fullName profileImage githubUsername',
  });

  if (!portfolio) {
    throw new ApiError(404, 'Portfolio not found');
  }

  return portfolio;
};

module.exports = {
  createPortfolio,
  getMyPortfolio,
  updateMyPortfolio,
  deleteMyPortfolio,
  getPublicPortfolio,
};
