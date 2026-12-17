const Product = require('../models/Product');
const defaults = require('../config/defaults');
const { calculateEstimate } = require('./calculationEngine');

// An error caused by the user's input (not a server bug).
// errorHandler sends it back as a 400 with this message.
function userError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

// input = { rooms, selectedProducts, wastagePercentage, doorAreaM2,
//           windowAreaM2, labourCost, sundriesCost }
// selectedProducts = [ { surfaceType, product, colourBand } ]
async function buildEstimate(input) {
  const selected = input.selectedProducts || [];

  // 1. Load the chosen products from the database
  const ids = selected.map((item) => item.product);
  const products = await Product.find({ _id: { $in: ids } });

  // 2. Build { surfaceType: product } and { surfaceType: colour band } for the engine
  const productsBySurface = {};
  const coloursBySurface = {};
  for (const item of selected) {
    const product = products.find((p) => String(p._id) === String(item.product));
    if (!product) {
      throw userError(`Product not found for ${item.surfaceType}`);
    }
    productsBySurface[item.surfaceType] = product;
    if (item.colourBand) {
      coloursBySurface[item.surfaceType] = item.colourBand;
    }
  }

  // 3. Run the engine. Its errors are messages meant for the user
  //    (e.g. "no verified spreading rate"), so they become 400 errors.
  try {
    return calculateEstimate({
      rooms: input.rooms,
      productsBySurface,
      coloursBySurface,
      wastagePercentage: input.wastagePercentage ?? defaults.wastagePercentage,
      doorAreaM2: input.doorAreaM2 ?? defaults.doorAreaM2,
      windowAreaM2: input.windowAreaM2 ?? defaults.windowAreaM2,
      labourCost: input.labourCost ?? 0,
      sundriesCost: input.sundriesCost ?? 0,
    });
  } catch (error) {
    throw userError(error.message);
  }
}

module.exports = { buildEstimate };