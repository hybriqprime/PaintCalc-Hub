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
    packSizes: [packSizeSchema],

    technicalSource: { type: String, trim: true, default: '' }, // where the data came from
    lastUpdated: { type: Date, default: Date.now },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// The same brand cannot have two products with the same name
productSchema.index({ brand: 1, name: 1 }, { unique: true });

// Safety rule: no "verified" product without the data the engine needs
productSchema.pre('validate', function () {
  if (this.isVerified) {
    if (!(this.spreadingRate > 0)) {
      this.invalidate('isVerified', 'Cannot verify a product without a spreading rate');
    }
    if (this.packSizes.length === 0) {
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