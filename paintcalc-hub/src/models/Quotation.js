const mongoose = require('mongoose');

// A quotation is a SNAPSHOT. If a product price changes next month,
// quotations already sent to clients must NOT change. So we copy the
// numbers here instead of pointing at live product data.
const lineItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true },
    quantity: { type: Number, required: true },
    unit: { type: String, default: '' }, // "tin", "lump sum"
    unitPrice: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
  },
  { _id: false }
);

// What will be painted (one line per room/area)
const scopeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    surfaceType: { type: String, required: true },
    netArea: { type: Number, required: true },
    coats: { type: Number, required: true },
  },
  { _id: false }
);

const quotationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    quotationNumber: { type: String, required: true }, // e.g. "PCH-0001"

    // Who issued the quotation (copied from the user's account)
    issuedBy: {
      name: { type: String, default: '' },
      businessName: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
    },

    clientName: { type: String, required: true },
    clientPhone: { type: String, default: '' },
    location: { type: String, default: '' },

    scope: [scopeSchema],
    lineItems: [lineItemSchema],
    materialCost: { type: Number, required: true },
    labourCost: { type: Number, default: 0 },
    sundriesCost: { type: Number, default: 0 },
    total: { type: Number, required: true },

    issueDate: { type: Date, default: Date.now },
    validUntil: { type: Date },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'issued'], default: 'draft' },
  },
  { timestamps: true }
);

// Numbers only need to be unique per painter
quotationSchema.index({ user: 1, quotationNumber: 1 }, { unique: true });

module.exports = mongoose.model('Quotation', quotationSchema);