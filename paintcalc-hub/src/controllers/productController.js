const Product = require('../models/Product');

// Only these fields can be set from outside. This stops anyone
// from sneaking in other fields (like _id or createdAt).
const EDITABLE_FIELDS = [
  'brand',
  'name',
  'category',
  'surfaceTypes',
  'spreadingRate',
  'recommendedCoats',
  'packSizes',
  'colourBands',
  'technicalSource',
  'isVerified',
  'active',
];

function pickEditableFields(body) {
  const data = {};
  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) data[field] = body[field];
  }
  return data;
}

// GET /api/products            -> active products
// GET /api/products?surfaceType=ceiling  -> only products for that surface
// GET /api/products?all=true   -> admin only: include inactive products too
async function listProducts(req, res) {
  const filter = {};

  if (!(req.query.all === 'true' && req.user.role === 'admin')) {
    filter.active = true;
  }
  if (req.query.surfaceType) {
    filter.surfaceTypes = req.query.surfaceType;
  }

  const products = await Product.find(filter).sort({ brand: 1, name: 1 });
  res.json({ products });
}

// GET /api/products/:id
async function getProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });
  res.json({ product });
}

// POST /api/products   (admin)
async function createProduct(req, res) {
  const product = await Product.create(pickEditableFields(req.body));
  res.status(201).json({ product });
}

// PUT /api/products/:id   (admin)
async function updateProduct(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found' });

  // We load the product, change it, then call save() so that
  // the safety rules in the model run (e.g. verified needs a spreading rate).
  product.set(pickEditableFields(req.body));
  await product.save();

  res.json({ product });
}

module.exports = { listProducts, getProduct, createProduct, updateProduct };