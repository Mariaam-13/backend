
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
];

const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return callback(
      new ApiError(400, 'Only JPEG, PNG, WEBP or GIF images are allowed')
    );
  }

  return callback(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
    files: 1,
  },
});

module.exports = { upload, ALLOWED_MIME_TYPES };
