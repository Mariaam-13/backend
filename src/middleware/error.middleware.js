const multer = require('multer');
const ApiError = require('../utils/ApiError');

/**
 * Centralized 404 for unmatched routes.
 */
const notFound = (req, res, next) => {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
};

/**
 * Converts every known error type into the API's error envelope:
 * { success: false, message: string, errors?: [{ field, message }] }
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong';
  let errors = err.errors;

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON in request body';
  }

  // Body too large
  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large';
  }

  // Mongoose schema validation
  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((error) => ({
      // Normalize "projects.0.title" to "projects[0].title" so nested field
      // paths look the same as express-validator's paths.
      field: error.path.replace(/\.(\d+)\./g, '[$1].'),
      message: error.message,
    }));
  }

  // Invalid ObjectId (e.g. /api/portfolios/not-an-id)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value for ${err.path}`;
    errors = undefined;
  }

  // Unique index violation
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    statusCode = 409;

    if (field === 'email') {
      message = 'An account with this email already exists';
    } else if (field === 'user') {
      message = 'You already have a portfolio. Update it instead of creating another.';
    } else {
      message = field ? `A record with this ${field} already exists` : 'Duplicate value';
    }

    errors = field ? [{ field, message }] : undefined;
  }

  // JWT errors that were not handled by the auth middleware
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Your session has expired. Please log in again.';
  }

  // Multer upload errors
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Image is too large. Please upload a smaller file.';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Unexpected file field. Upload a single file using the "image" field.';
    } else {
      message = `Upload failed: ${err.message}`;
    }
    errors = undefined;
  }

  // Never leak internals of unexpected errors
  if (statusCode >= 500 && !err.isOperational) {
    message = 'Something went wrong';
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    // eslint-disable-next-line no-console
    console.error('[error]', err);
  }

  if (res.headersSent) {
    return next(err);
  }

  const body = { success: false, message };
  if (Array.isArray(errors) && errors.length > 0) body.errors = errors;

  return res.status(statusCode).json(body);
};

module.exports = { notFound, errorHandler };
