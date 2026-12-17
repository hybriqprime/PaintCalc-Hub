require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../src/models/Product');

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const products = await Product.find().sort({ brand: 1, name: 1 }).lean();

  const rows = products.map((p) => {
    const allPriced =
      p.packSizes.length > 0 && p.packSizes.every((k) => typeof k.price === 'number');
    const usable =
      p.active &&
      p.isVerified &&
      p.spreadingRate > 0 &&
      p.surfaceTypes.length > 0 &&
      allPriced;

    return {
      product: `${p.brand} ${p.name}`,
      active: p.active ? 'yes' : 'NO',
      verified: p.isVerified ? 'YES' : 'no',
      rate: p.spreadingRate ?? '-',
      surfaces: p.surfaceTypes.length ? p.surfaceTypes.map((s) => s.replace('_wall', '')).join('+') : '-',
      priced: allPriced ? 'yes' : 'no',
      USABLE: usable ? 'YES' : '',
    };
  });

  console.table(rows);
  console.log(`${products.length} products in the database`);
  await mongoose.disconnect();
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});