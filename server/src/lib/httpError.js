/** An error that carries an HTTP status and a field -> message map for the client. */
class HttpError extends Error {
  constructor(status, errors, message) {
    super(message || Object.values(errors || {})[0] || 'Request failed');
    this.status = status;
    this.errors = errors;
  }
}

const badRequest = (errors) => new HttpError(400, errors);
const notFound = (what = 'Resource') => new HttpError(404, { general: `${what} not found.` });
const unauthorized = (message = 'Please log in.') => new HttpError(401, { general: message });
const forbidden = (message = 'You do not have access to this page.') => new HttpError(403, { general: message });

module.exports = { HttpError, badRequest, notFound, unauthorized, forbidden };
