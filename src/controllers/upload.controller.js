const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/apiResponse');

/**
 * Accepts a single multipart/form-data file in the "image" field.
 * Returns an absolute URL ready to store in profileImage/projects[].image.
 */
const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'No image provided. Send a file in the "image" field.');
  }

  const relativePath = `/uploads/${req.file.filename}`;
  const absoluteUrl = `${req.protocol}://${req.get('host')}${relativePath}`;

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Image uploaded successfully',
    data: {
      url: absoluteUrl,
      path: relativePath,
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size,
    },
  });
});

module.exports = { uploadImage };
