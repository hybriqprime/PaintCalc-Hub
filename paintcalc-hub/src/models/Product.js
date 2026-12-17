const mongoose = require('mongoose');
const { SURFACE_TYPES } = require('../config/surfaceTypes');

// One tin size and its price, e.g. { litres: 4, price: 12000 }
const packSizeSchema = new mongoose.Schema(
  {
    litres: { type: Number, required: true, min: 0.01 },
    price: { type: Number, min: 0, default: null }, // null = price not entered yet
  },
  { _id: false }
);

// One colour band with its own prices, e.g. "Light" or "Deep"
const colourBandSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    packSizes: [packSizeSchema],
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    brand: { type: String, required: true, trim: true }, // "CAP PLC", "Dulux", ...
    name: { type: String, required: true, trim: true }, // "Caplux", "Sandtex", ...
    category: { type: String, trim: true, default: 'Uncategorised' },
    surfaceTypes: [{ type: String, enum: SURFACE_TYPES }], // admin fills in

    // Empty (null) until an admin enters a value from the manufacturer's data
    spreadingRate: { type: Number, min: 0.01, default: null },
    spreadingRateUnit: {
      type: String,
      enum: ['m2_per_litre'],
      default: 'm2_per_litre',
    },
    // The admin ticks this ONLY after checking the manufacturer's source
    isVerified: { type: Boolean, default: false },

    recommendedCoats: { type: Number, min: 1, default: null },

    // Default packs and prices. Used when the product has no colour bands,
    // and as the fallback when no band was chosen.
    packSizes: [packSizeSchema],

    // Optional: a separate set of pack prices for each colour band
    colourBands: [colourBandSchema],

    technicalSource: { type: String, trim: true, default: '' }, // where the data came from
    lastUpdated: { type: Date, default: Date.now },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// The same brand cannot have two products with the same name
productSchema.index({ brand: 1, name: 1 }, { unique: true });

// Safety rules
productSchema.pre('validate', function () {
  // Colour bands: no duplicate names, and every band needs packs
  const seen = new Set();
  for (const band of this.colourBands) {
    const key = String(band.name || '').toLowerCase();
    if (seen.has(key)) {
      this.invalidate('colourBands', `Colour band "${band.name}" is listed twice`);
    }
    seen.add(key);
    if (band.packSizes.length === 0) {
      this.invalidate('colourBands', `Colour band "${band.name}" needs at least one pack size`);
    }
  }

  // No "verified" product without the data the engine needs
  if (this.isVerified) {
    const hasPacks =
      this.packSizes.length > 0 || this.colourBands.some((band) => band.packSizes.length > 0);

    if (!(this.spreadingRate > 0)) {
      this.invalidate('isVerified', 'Cannot verify a product without a spreading rate');
    }
    if (!hasPacks) {
      this.invalidate('isVerified', 'Cannot verify a product without pack sizes');
    }
    if (this.surfaceTypes.length === 0) {
      this.invalidate('isVerified', 'Cannot verify a product without surface types');
    }
  }
});

productSchema.pre('save', function () {
  this.lastUpdated = new Date();
});

module.exports = mongoose.model('Product', productSchema);