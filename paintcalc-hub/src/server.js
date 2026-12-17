require('dotenv').config();
const dns = require('dns');
const mongoose = require('mongoose');
const app = require('./app');

// Optional: on some Windows networks Node cannot look up Atlas addresses.
// Setting DNS_SERVERS=8.8.8.8,1.1.1.1 in .env makes Node use those servers.
if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
}

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    console.error('Missing MONGO_URI or JWT_SECRET. Check your .env file.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');

  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

start().catch((error) => {
  console.error('Could not start the server:', error.message);
  process.exit(1);
});