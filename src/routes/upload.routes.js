const express = require('express');
const { uploadImage } = require('../controllers/upload.controller');
const { upload } = require('../middleware/upload.middleware');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

router.post('/image', protect, upload.single('image'), uploadImage);

module.exports = router;
