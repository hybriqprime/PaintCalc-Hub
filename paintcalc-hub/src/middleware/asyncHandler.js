// Express route functions that use async/await can crash silently if
// something fails. This wrapper catches the error and passes it to our
// error handler instead.
module.exports = function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
};