/**
 * Accepts only absolute http(s) URLs. Empty values are considered valid so
 * optional fields can be omitted or cleared.
 */
const isValidUrl = (value) => {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

module.exports = isValidUrl;
