require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Product = require('./models/Product');

// Product NAMES only. No spreading rates, no prices, no pack sizes.
// An admin enters those from the manufacturer's data.
const CAP_PLC_PRODUCTS = ['Caplux', 'Sandtex'];

async function seed() {
  const { MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!MONGO_URI || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set MONGO_URI, ADMIN_EMAIL and ADMIN_PASSWORD in .env first');
  }

  await mongoose.connect(MONGO_URI);

  const adminExists = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (!adminExists) {
    await User.create({
      name: 'Administrator',
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      role: 'admin',
    });
    console.log(`Admin created: ${ADMIN_EMAIL}`);
  } else {
    console.log('Admin already exists, skipped');
  }

  for (const name of CAP_PLC_PRODUCTS) {
    const exists = await Product.findOne({ brand: 'CAP PLC', name });
    if (!exists) {
      await Product.create({ brand: 'CAP PLC', name });
      console.log(`Product created: CAP PLC ${name} (unverified, no specs yet)`);
    } else {
      console.log(`CAP PLC ${name} already exists, skipped`);
    }
  }

  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error('Seed failed:', error.message);
  process.exit(1);
});