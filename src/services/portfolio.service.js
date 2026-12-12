const crypto = require('crypto');
const mongoose = require('mongoose');
const Portfolio = require('../models/Portfolio');
const ApiError = require('../utils/ApiError');
const { sanitizePortfolioPayload } = require('../utils/portfolioPayload');


/**
 * Builds a readable, unique public slug such as "mariam-wagih-a3f9c1".
 * The random suffix keeps it unique and hard to guess one by one.
 */
const buildSlug = (name) => {
  const base = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'portfolio';
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
};

const generateUniqueSlug = async (name) => {
  for (let i = 0; i < 5; i += 1) {
    const slug = buildSlug(name);
    // eslint-disable-next-line no-await-in-loop
    const exists = await Portfolio.exists({ slug });
    if (!exists) return slug;
  }
  return `${buildSlug(name)}${Date.now().toString(36)}`;
};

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
  const data = sanitizePortfolioPayload(payload);
  const portfolio = await Portfolio.create({
    ...data,
    slug: await generateUniqueSlug(data.fullName || data.title),
    user: userId,
  });

  return portfolio;
};

const getMyPortfolios = async (userId) => {
  const portfolios = await Portfolio.find({ user: userId })
    .sort({ createdAt: -1 });

  // Older portfolios created before slugs existed get one the first time
  // their owner lists them, so every portfolio has a public link.
  for (const portfolio of portfolios) {
    if (!portfolio.slug) {
      // eslint-disable-next-line no-await-in-loop
      portfolio.slug = await generateUniqueSlug(portfolio.fullName || portfolio.title);
      // eslint-disable-next-line no-await-in-loop
      await portfolio.save();
    }
  }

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
const getPublicPortfolio = async (idOrSlug) => {
  // The public link can use either the readable slug or the Mongo id.
  const query = mongoose.isValidObjectId(idOrSlug)
    ? { $or: [{ _id: idOrSlug }, { slug: String(idOrSlug).toLowerCase() }] }
    : { slug: String(idOrSlug).toLowerCase() };

  const portfolio = await Portfolio.findOne(query).populate({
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