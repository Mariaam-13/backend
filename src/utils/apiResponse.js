/**
 * Single place that shapes successful API responses:
 * { success: true, message: string, data: object|null }
 */
const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null } = {}) =>
  res.status(statusCode).json({
    success: true,
    message,
    data,
  });

module.exports = { sendSuccess };
