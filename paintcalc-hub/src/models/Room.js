const mongoose = require('mongoose');
const { SURFACE_TYPES } = require('../config/surfaceTypes');
const defaults = require('../config/defaults');

// A door, window or other open space measured one by one, in metres.
// kind 'other' also has a name typed by the painter (arch, hatch, wardrobe ...).
const openingSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['door', 'window', 'other'], required: true },
    label: { type: String, trim: true, default: '' },
    width: { type: Number, required: true, min: 0.01 },
    height: { type: Number, required: true, min: 0.01 },
    quantity: {
      type: Number,
      min: 1,
      default: 1,
      validate: { validator: Number.isInteger, message: 'Quantity must be a whole number' },
    },
  },
  { _id: false }
);

// Rooms live INSIDE a project (embedded), so this exports a schema,
// not a model. A room always belongs to one project, so a separate
// collection would only add complexity.
const roomSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },

  // 'room' = all four walls (length, width, height)
  // 'wall' = one wall (width × height only)
  measureAs: { type: String, enum: ['room', 'wall'], default: 'room' },

  length: {
    type: Number,
    min: 0,
    default: 0,
    validate: {
      // Every area needs a length, except a single wall
      validator: function (value) {
        return value > 0 || this.measureAs === 'wall';
      },
      message: 'Length is required (or measure the area as one wall)',
    },
  },
  width: { type: Number, required: true, min: 0 },
  height: { type: Number, min: 0, default: 0 }, // not needed for ceilings and floors

  // Older projects stored only counts. They still work: the engine uses
  // the standard door and window sizes from config/defaults.js for them.
  doors: { type: Number, min: 0, default: 0 },
  windows: { type: Number, min: 0, default: 0 },

  // The way to enter doors, windows and other openings now: each one measured
  openings: [openingSchema],

  surfaceType: { type: String, enum: SURFACE_TYPES, required: true },
  coats: { type: Number, min: 1, default: defaults.coats },
});

module.exports = roomSchema;