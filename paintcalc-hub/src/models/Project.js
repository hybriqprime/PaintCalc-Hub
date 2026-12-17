const mongoose = require('mongoose');
const roomSchema = require('./Room');
const { SURFACE_TYPES } = require('../config/surfaceTypes');
const defaults = require('../config/defaults');

const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clientName: { type: String, required: true, trim: true },
    clientPhone: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    projectType: { type: String, trim: true, default: 'Residential' },

    rooms: [roomSchema],

    // One chosen product per surface type, e.g.
    // { surfaceType: 'interior_wall', product: <Product id>, colourBand: 'Light' }
    selectedProducts: [
      {
        _id: false,
        surfaceType: { type: String, enum: SURFACE_TYPES, required: true },
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        colourBand: { type: String, trim: true, default: '' }, // '' = none chosen
      },
    ],

    wastagePercentage: { type: Number, min: 0, default: defaults.wastagePercentage },
    doorAreaM2: { type: Number, min: 0, default: defaults.doorAreaM2 },
    windowAreaM2: { type: Number, min: 0, default: defaults.windowAreaM2 },

    labourCost: { type: Number, min: 0, default: 0 },
    sundriesCost: { type: Number, min: 0, default: 0 },

    // Filled in by the calculation engine, never typed by the user
    totalMaterialCost: { type: Number, default: null },
    totalProjectCost: { type: Number, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);