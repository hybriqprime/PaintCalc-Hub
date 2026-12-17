require('dotenv').config();
const dns = require('dns');
const mongoose = require('mongoose');
const Product = require('../src/models/Product');
const { buildEstimate } = require('../src/services/estimateService');

if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI);

  const product = await Product.findOne({ brand: 'CAP PLC', name: 'Caplux Emulsion' });
  if (!product) throw new Error('CAP PLC Caplux Emulsion was not found');
  console.log(`Colour bands: ${product.colourBands.map((b) => b.name).join(', ') || 'none'}\n`);

  // The same living room as before: 45 m² gross, 1 door, 2 windows, 2 coats
  const rooms = [
    { name: 'Living room', length: 5, width: 4, height: 2.5, doors: 1, windows: 2, surfaceType: 'interior_wall', coats: 2 },
  ];

  for (const band of ['White', 'Light', 'Deep', 'Extra Deep', '']) {
    try {
      const estimate = await buildEstimate({
        rooms,
        selectedProducts: [{ surfaceType: 'interior_wall', product: product._id, colourBand: band }],
      });
      const m = estimate.materials[0];
      const tins = m.packs.map((p) => `${p.quantity} x ${p.litres}L`).join(', ');
      console.log(`${(band || '(none)').padEnd(12)} ${tins.padEnd(10)} materials: ${m.cost}   warnings: ${estimate.warnings.length}`);
    } catch (error) {
      console.log(`${(band || '(none)').padEnd(12)} ERROR: ${error.message}`);
    }
  }

  await mongoose.disconnect();
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});