const mongoose = require('mongoose');
const { SURFACE_TYPES } = require('../config/surfaceTypes');
const defaults = require('../config/defaults');

// Rooms live INSIDE a project (embedded), so this exports a schema,
// not a model. A room always belongs to one project, so a separate
// collection would only add complexity.
const roomSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  length: { type: Number, required: true, min: 0 },
  width: { type: Number, required: true, min: 0 },
  height: { type: Number, min: 0, default: 0 }, // not needed for ceilings
  doors: { type: Number, min: 0, default: 0 },
  windows: { type: Number, min: 0, default: 0 },
  surfaceType: { type: String, enum: SURFACE_TYPES, required: true },
  coats: { type: Number, min: 1, default: defaults.coats },
});

module.exports = roomSchema;