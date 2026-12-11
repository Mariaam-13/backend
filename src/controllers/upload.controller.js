
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/apiResponse');
const cloudinary = require('../config/cloudinary');

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(
      400,
      'No image provided. Send a file in the "image" field.'
    );
  }

  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'portfoliogenie/images',
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(req.file.buffer);
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Image uploaded successfully',
    data: {
      url: result.secure_url,
      publicId: result.public_id,
      mimetype: req.file.mimetype,
      size: req.file.size,
    },
  });
});

module.exports = { uploadImage };
