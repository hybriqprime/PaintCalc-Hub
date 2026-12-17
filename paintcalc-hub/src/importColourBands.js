require('dotenv').config();
const dns = require('dns');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Product = require('./models/Product');

// Same optional DNS setting as the server (for networks that block Atlas lookups)
if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
}

async function importColourBands() {
  const file = path.join(__dirname, '..', 'data', 'colourBands.json');
  const items = JSON.parse(fs.readFileSync(file, 'utf8'));

  await mongoose.connect(process.env.MONGO_URI);

  for (const item of items) {
    const product = await Product.findOne({ brand: item.brand, name: item.name });
    if (!product) {
      console.log(`NOT FOUND: ${item.brand} ${item.name}`);
      continue;
    }

    product.colourBands = item.colourBands;

    try {
      await product.save(); // runs the model's safety rules
      console.log(`OK: ${item.brand} ${item.name} (${item.colourBands.length} colour bands)`);
    } catch (error) {
      console.log(`FAILED: ${item.brand} ${item.name}: ${error.message}`);
    }
  }

  await mongoose.disconnect();
}

importColourBands().catch((error) => {
  console.error('Import failed:', error.message);
  process.exit(1);
});