const portfolioService = require('../services/portfolio.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const createPortfolio = asyncHandler(async (req, res) => {
  const portfolio = await portfolioService.createPortfolio(req.userId, req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Portfolio created successfully',
    data: { portfolio },
  });
});

const getMyPortfolios = asyncHandler(async (req, res) => {
  const portfolios = await portfolioService.getMyPortfolios(req.userId);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Portfolios retrieved successfully',
    data: { portfolios },
  });
});

const updatePortfolio = asyncHandler(async (req, res) => {
  const portfolio = await portfolioService.updateMyPortfolio(
    req.userId,
    req.params.id,
    req.body
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Portfolio updated successfully',
    data: { portfolio },
  });
});

const deletePortfolio = asyncHandler(async (req, res) => {
  const deleted = await portfolioService.deleteMyPortfolio(
    req.userId,
    req.params.id
  );

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Portfolio deleted successfully',
    data: deleted,
  });
});

const getPublicPortfolio = asyncHandler(async (req, res) => {
  const portfolio = await portfolioService.getPublicPortfolio(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Public portfolio retrieved successfully',
    data: { portfolio },
  });
});

module.exports = {
  createPortfolio,
  getMyPortfolios,
  updatePortfolio,
  deletePortfolio,
  getPublicPortfolio,
};