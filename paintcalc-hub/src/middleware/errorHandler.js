// Express knows this is an error handler because it has FOUR parameters.
// Every error that reaches here becomes a clean JSON message.
module.exports = function errorHandler(err, req, res, next) {
  // Errors we threw on purpose, with a status code attached
  if (err.statusCode) {
    return res.status(err.statusCode).json({ message: err.message });
  }
  // Bad id format, e.g. /api/products/abc
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for ${err.path}` });
  }
  // A Mongoose rule was broken (required field, min value, ...)
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: messages.join('. ') });
  }
  // Duplicate (same email, or same brand + product name)
  if (err.code === 11000) {
    return res.status(409).json({ message: 'That record already exists' });
  }

  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
};