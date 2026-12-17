const Project = require('../models/Project');
const { buildEstimate } = require('../services/estimateService');

// Only these fields can be set from outside.
// Totals are NOT here: only the engine may write them.
const EDITABLE_FIELDS = [
  'clientName',
  'clientPhone',
  'location',
  'projectType',
  'rooms',
  'selectedProducts',
  'wastagePercentage',
  'doorAreaM2',
  'windowAreaM2',
  'labourCost',
  'sundriesCost',
];

function pickEditableFields(body) {
  const data = {};
  for (const field of EDITABLE_FIELDS) {
    if (body[field] !== undefined) data[field] = body[field];
  }
  return data;
}

// Always search by id AND owner, so nobody can open another painter's project
function findOwnProject(req) {
  return Project.findOne({ _id: req.params.id, user: req.user._id });
}

// POST /api/projects
async function createProject(req, res) {
  const project = await Project.create({
    ...pickEditableFields(req.body),
    user: req.user._id,
  });
  res.status(201).json({ project });
}

// GET /api/projects   (short summary list, newest first)
async function listProjects(req, res) {
  const projects = await Project.find({ user: req.user._id })
    .select('clientName clientPhone location projectType totalProjectCost createdAt updatedAt')
    .sort({ updatedAt: -1 });
  res.json({ projects });
}

// GET /api/projects/:id
async function getProject(req, res) {
  const project = await findOwnProject(req);
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json({ project });
}

// PUT /api/projects/:id
async function updateProject(req, res) {
  const project = await findOwnProject(req);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  project.set(pickEditableFields(req.body));

  // The inputs changed, so the old totals are out of date. Clear them.
  project.totalMaterialCost = null;
  project.totalProjectCost = null;

  await project.save();
  res.json({ project });
}

// DELETE /api/projects/:id
// Quotations already made from this project are kept (they are snapshots).
async function deleteProject(req, res) {
  const project = await Project.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!project) return res.status(404).json({ message: 'Project not found' });
  res.json({ message: 'Project deleted' });
}

// POST /api/projects/:id/estimate
// Runs the engine on the SAVED project and stores the totals on it.
async function estimateProject(req, res) {
  const project = await findOwnProject(req);
  if (!project) return res.status(404).json({ message: 'Project not found' });

  const estimate = await buildEstimate(project.toObject());

  project.totalMaterialCost = estimate.totals.totalMaterialCost;
  project.totalProjectCost = estimate.totals.totalProjectCost;
  await project.save();

  res.json({ estimate });
}

module.exports = {
  createProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
  estimateProject,
};