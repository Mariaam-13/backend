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
  const portfolio = await Portfolio.create({
    ...sanitizePortfolioPayload(payload),
    user: userId,
  });

  return portfolio;
};

const getMyPortfolios = async (userId) => {
  const portfolios = await Portfolio.find({ user: userId })
    .sort({ createdAt: -1 });

  return portfolios;
};

const updateMyPortfolio = async (userId, portfolioId, payload) => {
  assertValidPortfolioId(portfolioId);

  const portfolio = await Portfolio.findOne({
    _id: portfolioId,
    user: userId,
  });

  if (!portfolio) {
    throw new ApiError(404, 'Portfolio not found');
  }

  portfolio.set(sanitizePortfolioPayload(payload));
  await portfolio.save();

  return portfolio;
};

const deleteMyPortfolio = async (userId, portfolioId) => {
  assertValidPortfolioId(portfolioId);

  const portfolio = await Portfolio.findOneAndDelete({
    _id: portfolioId,
    user: userId,
  });

  if (!portfolio) {
    throw new ApiError(404, 'Portfolio not found');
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
  getMyPortfolios,
  updateMyPortfolio,
  deleteMyPortfolio,
  getPublicPortfolio,
};
