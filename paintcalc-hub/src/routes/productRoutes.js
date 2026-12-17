const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { protect, adminOnly } = require('../middleware/auth');
const {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
} = require('../controllers/productController');

const router = express.Router();

router.use(protect); // every product route needs a login

router.get('/', asyncHandler(listProducts));
router.get('/:id', asyncHandler(getProduct));
router.post('/', adminOnly, asyncHandler(createProduct));
router.put('/:id', adminOnly, asyncHandler(updateProduct));

module.exports = router;