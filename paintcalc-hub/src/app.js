const express = require('express');
const helmet = require('helmet');
const path = require('path');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// On a hosting service, requests arrive through the host's proxy.
// This lets the app see the real visitor address (the login limiter needs it).
app.set('trust proxy', 1);

// Security headers. The app and its API share one address, so no cross-site (CORS) access is allowed.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        // data: shows logos stored in the database, blob: is used while a chosen logo is resized
        'img-src': ["'self'", 'data:', 'blob:'],
        // This default would break http://localhost, so it is switched off
        'upgrade-insecure-requests': null,
      },
    },
  })
);

app.use(express.json({ limit: '1mb' })); // lets us read JSON sent by the browser (logos need more than the default)

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/estimates', require('./routes/estimateRoutes'));
app.use('/api/projects', require('./routes/projectRoutes'));
app.use('/api/quotations', require('./routes/quotationRoutes'));

// Serve the frontend files from the /client folder
app.use(express.static(path.join(__dirname, '..', 'client')));

// Anything else: not found
app.use((req, res) => {
  res.status(404).json({ message: 'Not found' });
});

app.use(errorHandler); // must be last

module.exports = app;