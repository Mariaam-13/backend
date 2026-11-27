const express = require('express');
const authRoutes = require('./auth.routes');
const portfolioRoutes = require('./portfolio.routes');
const uploadRoutes = require('./upload.routes');
const { healthCheck } = require('../controllers/health.controller');

const router = express.Router();

router.get('/health', healthCheck);
router.use('/auth', authRoutes);
router.use('/portfolios', portfolioRoutes);
router.use('/uploads', uploadRoutes);

module.exports = router;
