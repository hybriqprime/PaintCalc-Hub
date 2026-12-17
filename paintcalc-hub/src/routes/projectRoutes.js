const express = require('express');
const asyncHandler = require('../middleware/asyncHandler');
const { protect } = require('../middleware/auth');
const {
  createProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
  estimateProject,
} = require('../controllers/projectController');
const { createQuotation } = require('../controllers/quotationController');

const router = express.Router();

router.use(protect); // every project route needs a login

router.post('/', asyncHandler(createProject));
router.get('/', asyncHandler(listProjects));
router.get('/:id', asyncHandler(getProject));
router.put('/:id', asyncHandler(updateProject));
router.delete('/:id', asyncHandler(deleteProject));
router.post('/:id/estimate', asyncHandler(estimateProject));
router.post('/:id/quotation', asyncHandler(createQuotation));

module.exports = router;