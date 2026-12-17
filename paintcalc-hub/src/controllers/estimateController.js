const { buildEstimate } = require('../services/estimateService');

// POST /api/estimates/calculate
// Does NOT save anything. It just runs the engine and returns the result.
async function calculate(req, res) {
  const estimate = await buildEstimate(req.body);
  res.json({ estimate });
}

module.exports = { calculate };