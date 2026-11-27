/**
 * Returns a new object containing only the allowed keys that are present in
 * the source. Used to block mass-assignment of fields such as `user`,
 * `_id`, `createdAt` or `updatedAt`.
 */
const pick = (source, keys) => {
  const result = {};
  if (!source || typeof source !== 'object') return result;

  keys.forEach((key) => {
    if (source[key] !== undefined) result[key] = source[key];
  });

  return result;
};

module.exports = pick;
