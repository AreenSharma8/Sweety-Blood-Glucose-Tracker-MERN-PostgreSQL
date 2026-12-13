const { HttpError } = require('../lib/httpError');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ errors: err.errors });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ errors: { general: 'Request body must be valid JSON.' } });
  }
  console.error(err);
  return res.status(500).json({ errors: { general: 'Something went wrong. Please try again.' } });
}

module.exports = errorHandler;
