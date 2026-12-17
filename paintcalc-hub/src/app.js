const express = require('express');
const cors = require('cors');
const path = require('path');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json()); // lets us read JSON sent by the browser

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