const Project = require('../models/Project');
const Quotation = require('../models/Quotation');
const Counter = require('../models/Counter');
const { buildEstimate } = require('../services/estimateService');

// Gives this user the next number: PCH-0001, PCH-0002, ...
async function nextQuotationNumber(userId) {
  const counter = await Counter.findOneAndUpdate(
    { _id: `quotation:${userId}` },
    { $inc: { seq: 1 } }, // add 1 in a single safe step
    { upsert: true, new: true } // create it if missing, return the updated one
  );
  return `PCH-${String(counter.seq).padStart(4, '0')}`;
}

// POST /api/projects/:id/quotation
// Body (optional): { "notes": "...", "validDays": 14 }
async function createQuotation(req, res) {
  const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
  if (!project) return res.status(404).json({ message: 'Project not found' });

  // Calculate FRESH, so the quotation always matches today's inputs and prices
  const estimate = await buildEstimate(project.toObject());

  // No quotation if any price is missing. Never send a half-priced quote.
  if (estimate.totals.totalProjectCost === null) {
    return res.status(400).json({
      message: 'Some products have no pack prices yet, so a quotation cannot be made',
      warnings: estimate.warnings,
    });
  }

  // Turn the estimate into quotation lines
  const lineItems = [];
  for (const material of estimate.materials) {
    for (const pack of material.packs) {
      lineItems.push({
        description: `${material.brand} ${material.name} ${pack.litres}L`,
        quantity: pack.quantity,
        unit: 'tin',
        unitPrice: pack.unitPrice,
        amount: pack.lineTotal,
      });
    }
  }
  const { labourCost, sundriesCost } = estimate.totals;
  if (labourCost > 0) {
    lineItems.push({ description: 'Labour', quantity: 1, unit: 'lump sum', unitPrice: labourCost, amount: labourCost });
  }
  if (sundriesCost > 0) {
    lineItems.push({ description: 'Sundries', quantity: 1, unit: 'lump sum', unitPrice: sundriesCost, amount: sundriesCost });
  }

  const validDays = Number(req.body.validDays) || 14;
  const validUntil = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);

  // Get the number AFTER the estimate succeeded, so failed attempts waste no numbers
  const quotationNumber = await nextQuotationNumber(req.user._id);

  const quotation = await Quotation.create({
    user: req.user._id,
    project: project._id,
    quotationNumber,
    issuedBy: {
      name: req.user.name,
      businessName: req.user.businessName,
      phone: req.user.phone,
      email: req.user.email,
    },
    clientName: project.clientName,
    clientPhone: project.clientPhone,
    location: project.location,
    scope: estimate.rooms.map((r) => ({
      name: r.name,
      surfaceType: r.surfaceType,
      netArea: r.netArea,
      coats: r.coats,
    })),
    lineItems,
    materialCost: estimate.totals.totalMaterialCost,
    labourCost,
    sundriesCost,
    total: estimate.totals.totalProjectCost,
    validUntil,
    notes: req.body.notes || '',
  });

  // Keep the project's saved totals in step with what was quoted
  project.totalMaterialCost = estimate.totals.totalMaterialCost;
  project.totalProjectCost = estimate.totals.totalProjectCost;
  await project.save();

  res.status(201).json({ quotation });
}

// GET /api/quotations
async function listQuotations(req, res) {
  const quotations = await Quotation.find({ user: req.user._id })
    .select('quotationNumber clientName total issueDate validUntil status')
    .sort({ createdAt: -1 });
  res.json({ quotations });
}

// GET /api/quotations/:id
async function getQuotation(req, res) {
  const quotation = await Quotation.findOne({ _id: req.params.id, user: req.user._id });
  if (!quotation) return res.status(404).json({ message: 'Quotation not found' });
  res.json({ quotation });
}

// DELETE /api/quotations/:id
// Searches by id AND owner, so nobody can delete another painter's quotation.
async function deleteQuotation(req, res) {
  const quotation = await Quotation.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!quotation) return res.status(404).json({ message: 'Quotation not found' });
  res.json({ message: 'Quotation deleted' });
}

module.exports = { createQuotation, listQuotations, getQuotation, deleteQuotation };