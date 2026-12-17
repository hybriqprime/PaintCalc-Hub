require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Product = require('./models/Product');

// Fields we are allowed to copy from the JSON file into the database
const FIELDS = [
  'category',
  'surfaceTypes',
  'spreadingRate',
  'recommendedCoats',
  'packSizes',
  'technicalSource',
  'isVerified',
  'active',
];

// A value counts as "empty" if you have not filled it in yet.
// Empty values are skipped, so they never overwrite real data.
function isEmpty(value) {
  return (
    value === null ||
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  );
}

async function importProducts() {
  const file = path.join(__dirname, '..', 'data', 'capProducts.json');
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));

  await mongoose.connect(process.env.MONGO_URI);

  for (const item of items) {
    // Find the product by brand + name, or start a new one
    let product = await Product.findOne({ brand: item.brand, name: item.name });
    if (!product) {
      product = new Product({ brand: item.brand, name: item.name });
    }

    for (const field of FIELDS) {
      if (!isEmpty(item[field])) {
        product.set(field, item[field]);
      }
    }

    try {
      // save() runs the model's safety rules
      await product.save();
      const status = product.isVerified ? 'VERIFIED' : 'unverified';
      console.log(`OK: ${item.brand} ${item.name} (${status})`);
    } catch (error) {
      console.log(`FAILED: ${item.brand} ${item.name}: ${error.message}`);
    }
  }

  await mongoose.disconnect();
}

importProducts().catch((error) => {
  console.error('Import failed:', error.message);
  process.exit(1);
});