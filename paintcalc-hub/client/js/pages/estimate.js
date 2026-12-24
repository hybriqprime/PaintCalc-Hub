import { api } from '../api.js';
import { esc, money, surfaceLabel } from '../utils.js';

const STEPS = ['Project Information', 'Measurements', 'Products', 'Estimate', 'Quotation'];

// The three ways to measure. Each one decides which surfaces can be chosen
// and which boxes the form shows. These surface names must match
// src/config/surfaceTypes.js.
//   walls: all four walls of a room (length × width × height)
//   flat:  a floor or ceiling      (length × width)
//   wall:  a single wall           (width × height)
const METHODS = {
  walls: { label: 'Walls of a room (length × width × height)', surfaces: ['interior_wall', 'exterior_wall'] },
  flat: { label: 'Floor or ceiling (length × width)', surfaces: ['ceiling', 'floor'] },
  wall: { label: 'Single wall (width × height)', surfaces: ['interior_wall', 'exterior_wall'] },
};
const FLAT_SURFACES = ['ceiling', 'floor'];
const isFlat = (surfaceType) => FLAT_SURFACES.includes(surfaceType);

// ONLY for older projects that were saved with door and window COUNTS.
// These are the sizes the app used for them back then, so their totals stay
// the same when the project is opened. New doors and windows are never given a size.
const LEGACY_SIZES = {
  door: { width: 0.9, height: 2.1 },
  window: { width: 1.2, height: 1.2 },
};

// Everything the wizard remembers lives in ONE object.
// (In React this becomes useState.)
function freshState() {
  return {
    step: 1,
    fromEdit: false, // true when the wizard was opened from a saved project
    project: { clientName: '', clientPhone: '', location: '', projectType: 'Residential' },
    rooms: [],
    selected: {}, // { interior_wall: '<product id>' }
    bands: {}, // { interior_wall: 'Light' }  (colour band per surface)
    productsBySurface: {}, // products loaded from the API
    settings: { wastagePercentage: 10, labourCost: 0, sundriesCost: 0 },
    calculatedWith: null, // the settings used for the estimate on screen
    estimate: null,
    projectId: null, // set once the project is saved
    quotation: null, // set once the quotation is created
  };
}

let state = freshState();

// ---------- Small helpers ----------

function usedSurfaces() {
  return [...new Set(state.rooms.map((room) => room.surfaceType))];
}

function showError(body, message) {
  body.querySelector('#error').innerHTML = `<div class="alert error">${esc(message)}</div>`;
}

// The data the server needs to calculate
function buildPayload() {
  return {
    rooms: state.rooms,
    selectedProducts: usedSurfaces().map((surface) => ({
      surfaceType: surface,
      product: state.selected[surface],
      colourBand: state.bands[surface] || '',
    })),
    wastagePercentage: state.settings.wastagePercentage,
    labourCost: state.settings.labourCost,
    sundriesCost: state.settings.sundriesCost,
  };
}

function isUsable(product) {
  return product.isVerified === true && product.spreadingRate > 0;
}

function packsPriced(packs) {
  return packs.length > 0 && packs.every((p) => typeof p.price === 'number');
}

// With colour bands, every band needs prices. Without, the normal packs do.
function hasAllPrices(product) {
  const bands = product.colourBands || [];
  if (bands.length > 0) return bands.every((band) => packsPriced(band.packSizes));
  return packsPriced(product.packSizes);
}

// Loads a saved project from the server into the wizard
async function loadProject(id) {
  const { project } = await api('GET', `/projects/${id}`);

  state = freshState();
  state.fromEdit = true;
  state.projectId = project._id;
  state.project = {
    clientName: project.clientName,
    clientPhone: project.clientPhone,
    location: project.location,
    projectType: project.projectType,
  };

  // Keep only the fields the wizard uses (drops database ids)
  state.rooms = project.rooms.map((r) => {
    const openings = (r.openings || []).map((o) => ({
      kind: o.kind,
      label: o.label || '',
      width: o.width,
      height: o.height,
      quantity: o.quantity,
    }));

    // Older projects stored only counts. Show them as openings of the sizes the
    // app used back then, so the totals stay the same and the painter can correct them.
    if (r.doors > 0) openings.push({ kind: 'door', label: '', ...LEGACY_SIZES.door, quantity: r.doors });
    if (r.windows > 0) openings.push({ kind: 'window', label: '', ...LEGACY_SIZES.window, quantity: r.windows });

    return {
      name: r.name,
      surfaceType: r.surfaceType,
      measureAs: r.measureAs || 'room', // older projects were all measured as whole rooms
      length: r.length,
      width: r.width,
      height: r.height,
      doors: 0,
      windows: 0,
      openings,
      coats: r.coats,
    };
  });

  for (const item of project.selectedProducts) {
    state.selected[item.surfaceType] = item.product;
    state.bands[item.surfaceType] = item.colourBand || '';
  }
  state.settings = {
    wastagePercentage: project.wastagePercentage,
    labourCost: project.labourCost,
    sundriesCost: project.sundriesCost,
  };
}

// ---------- The page ----------

// Called whenever the address changes to #/estimate or #/estimate/<project id>
export async function renderEstimate(main, route) {
  const id = route && route.id;

  if (id) {
    main.innerHTML = '<p class="muted">Loading project…</p>';
    await loadProject(id); // an error here is shown by the app shell
  } else if (state.fromEdit) {
    state = freshState(); // "New Estimate" after editing must start blank
  }

  draw(main);
}

const STEP_RENDERERS = [step1, step2, step3, step4, step5];

function draw(main) {
  main.innerHTML = `
    <div class="page-head"><h1>${state.fromEdit ? 'Edit Estimate' : 'New Estimate'}</h1></div>
    <ol class="stepper">
      ${STEPS.map((label, i) => {
        const n = i + 1;
        const cls = n === state.step ? 'active' : n < state.step ? 'done' : '';
        return `<li class="${cls}"><span>${n}</span>${label}</li>`;
      }).join('')}
    </ol>
    <div class="card" id="step-body"></div>`;

  const body = main.querySelector('#step-body');
  STEP_RENDERERS[state.step - 1](body, () => draw(main));
}

// ---------- Step 1: Project information ----------

function step1(body, redraw) {
  const p = state.project;
  const types = ['Residential', 'Commercial', 'Industrial', 'Other'];

  body.innerHTML = `
    <h2>Step 1 — Project Information</h2>
    <form id="form" class="form-grid">
      <label>Client name *<input name="clientName" value="${esc(p.clientName)}" required></label>
      <label>Client phone<input name="clientPhone" type="tel" value="${esc(p.clientPhone)}"></label>
      <label>Location<input name="location" value="${esc(p.location)}" placeholder="e.g. Lekki, Lagos"></label>
      <label>Project type
        <select name="projectType">
          ${types.map((t) => `<option ${t === p.projectType ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </label>
      <div class="actions full"><button class="btn primary" type="submit">Next: Measurements →</button></div>
    </form>`;

  body.querySelector('#form').onsubmit = (e) => {
    e.preventDefault();
    Object.assign(state.project, Object.fromEntries(new FormData(e.target)));
    state.step = 2;
    redraw();
  };
}

// ---------- Step 2: Measurements (three methods) ----------

// One opening line. Width and height start EMPTY: the painter types the real
// measurement, and the form will not accept the line until both are filled in.
// 'other' also asks for a name (arch, hatch, built-in wardrobe ...).
function openingRow(kind) {
  const first =
    kind === 'other'
      ? '<label>Name<input class="op-label" required placeholder="e.g. arch, hatch"></label>'
      : `<strong>${kind === 'door' ? 'Door' : 'Window'}</strong>`;

  return `
    <div class="opening-row" data-kind="${kind}">
      ${first}
      <label>Width (m)<input class="op-width" type="number" step="0.01" min="0.01" required></label>
      <label>Height (m)<input class="op-height" type="number" step="0.01" min="0.01" required></label>
      <label>Qty<input class="op-qty" type="number" step="1" min="1" value="1" required></label>
      <button type="button" class="btn small danger remove-opening">Remove</button>
    </div>`;
}

// For the room list, e.g. "1 × door 0.9 × 2.1 m" or "1 × Arch 1 × 2.2 m"
function openingsText(room) {
  if (isFlat(room.surfaceType)) return '—';
  if (!room.openings || room.openings.length === 0) return '<span class="muted">none</span>';
  return room.openings
    .map((o) => `${o.quantity} × ${esc(o.kind === 'other' ? o.label || 'opening' : o.kind)} ${o.width} × ${o.height} m`)
    .join('<br>');
}

// For the room list: the sizes that were entered
function sizeText(r) {
  if (isFlat(r.surfaceType)) return `${r.length} × ${r.width}`;
  if (r.measureAs === 'wall') return `One wall: ${r.width} × ${r.height}`;
  return `${r.length} × ${r.width} × ${r.height}`;
}

function step2(body, redraw) {
  body.innerHTML = `
    <h2>Step 2 — Measurements</h2>
    <p class="muted">Enter sizes in metres. Choose how to measure each area: <strong>walls of a room</strong> (all four walls from length, width and height), a <strong>floor or ceiling</strong> (length × width), or a <strong>single wall</strong> (width × height). Add one line for each area to be painted.</p>

    <form id="room-form" class="form-grid">
      <label>Area name *<input name="name" required placeholder="e.g. Bedroom 1 walls, Bedroom 1 ceiling, or Front wall"></label>
      <label>Measure as
        <select name="method">
          ${Object.entries(METHODS)
            .map(([key, m]) => `<option value="${key}">${m.label}</option>`)
            .join('')}
        </select>
      </label>
      <label>Surface
        <select name="surfaceType"></select>
      </label>
      <label id="length-label">Length (m)<input name="length" type="number" step="0.01" min="0.01" required></label>
      <label><span id="width-text">Width (m)</span><input name="width" type="number" step="0.01" min="0.01" required></label>
      <label id="height-label">Height (m)<input name="height" type="number" step="0.01" min="0.01" required></label>
      <label>Coats<input name="coats" type="number" step="1" min="1" value="2" required></label>

      <div class="openings full" id="openings-block">
        <strong>Doors, windows and other openings</strong>
        <p class="muted">Measure every opening on this wall and type its real width and height. Nothing is assumed, because sizes differ. Their area is taken off the wall. Use Qty when several are exactly the same size.</p>
        <div id="openings"></div>
        <div class="actions">
          <button type="button" class="btn small" id="add-door">+ Add door</button>
          <button type="button" class="btn small" id="add-window">+ Add window</button>
          <button type="button" class="btn small" id="add-other">+ Add other opening</button>
        </div>
      </div>

      <div class="actions full"><button class="btn" type="submit">+ Add area</button></div>
    </form>

    <div id="room-list"></div>
    <div id="error"></div>
    <div class="actions between">
      <button class="btn" id="back">← Back</button>
      <button class="btn primary" id="next">Next: Products →</button>
    </div>`;

  const form = body.querySelector('#room-form');
  const methodSelect = form.querySelector('[name=method]');
  const surfaceSelect = form.querySelector('[name=surfaceType]');
  const lengthLabel = form.querySelector('#length-label');
  const lengthInput = form.querySelector('[name=length]');
  const heightLabel = form.querySelector('#height-label');
  const heightInput = form.querySelector('[name=height]');
  const widthText = form.querySelector('#width-text');
  const openingsBlock = form.querySelector('#openings-block');
  const openingsBox = form.querySelector('#openings');

  // Shows only what the chosen method needs.
  // (Disabled boxes are skipped by the browser's form checks and the form data.)
  function syncForm() {
    const method = methodSelect.value;
    const flat = method === 'flat';
    const oneWall = method === 'wall';

    // Surface choices for this method (keeps the current one if it is still allowed)
    const current = surfaceSelect.value;
    surfaceSelect.innerHTML = METHODS[method].surfaces
      .map((s) => `<option value="${s}" ${s === current ? 'selected' : ''}>${surfaceLabel(s)}</option>`)
      .join('');

    lengthLabel.hidden = oneWall; // a single wall has no length
    lengthInput.disabled = oneWall;
    lengthInput.required = !oneWall;

    widthText.textContent = oneWall ? 'Wall width (m)' : 'Width (m)';

    heightLabel.hidden = flat; // a floor or ceiling has no height
    heightInput.disabled = flat;
    heightInput.required = !flat;

    openingsBlock.hidden = flat; // no doors or windows on a floor or ceiling
    openingsBox.querySelectorAll('input').forEach((input) => {
      input.disabled = flat;
    });
  }
  methodSelect.onchange = syncForm;
  syncForm();

  // One listener handles the add and remove buttons, including lines added later
  form.addEventListener('click', (e) => {
    const t = e.target;
    if (t.id === 'add-door') openingsBox.insertAdjacentHTML('beforeend', openingRow('door'));
    else if (t.id === 'add-window') openingsBox.insertAdjacentHTML('beforeend', openingRow('window'));
    else if (t.id === 'add-other') openingsBox.insertAdjacentHTML('beforeend', openingRow('other'));
    else if (t.classList.contains('remove-opening')) t.closest('.opening-row').remove();
  });

  function drawRooms() {
    const box = body.querySelector('#room-list');
    if (state.rooms.length === 0) {
      box.innerHTML = '<p class="muted">No areas added yet.</p>';
      return;
    }

    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>Area</th><th>Surface</th><th>Size (m)</th><th>Openings</th><th class="num">Coats</th><th></th></tr></thead>
        <tbody>
          ${state.rooms
            .map(
              (r, i) => `
            <tr>
              <td>${esc(r.name)}</td>
              <td>${surfaceLabel(r.surfaceType)}</td>
              <td>${sizeText(r)}</td>
              <td>${openingsText(r)}</td>
              <td class="num">${r.coats}</td>
              <td><button class="btn small danger" data-remove="${i}">Remove</button></td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table></div>`;

    box.querySelectorAll('[data-remove]').forEach((button) => {
      button.onclick = () => {
        state.rooms.splice(Number(button.dataset.remove), 1);
        state.estimate = null;
        drawRooms();
      };
    });
  }

  form.onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form)); // only the named boxes; disabled ones are left out
    const flat = data.method === 'flat';
    const oneWall = data.method === 'wall';
    const height = flat ? 0 : Number(data.height);

    const openings = flat
      ? []
      : [...openingsBox.querySelectorAll('.opening-row')].map((row) => {
          const labelInput = row.querySelector('.op-label');
          return {
            kind: row.dataset.kind,
            label: labelInput ? labelInput.value.trim() : '',
            width: Number(row.querySelector('.op-width').value),
            height: Number(row.querySelector('.op-height').value),
            quantity: Number(row.querySelector('.op-qty').value),
          };
        });

    // A quick check so the painter sees the problem straight away
    if (openings.some((o) => o.height > height)) {
      showError(body, 'An opening is taller than the wall. Check the heights.');
      return;
    }
    body.querySelector('#error').innerHTML = '';

    state.rooms.push({
      name: data.name.trim(),
      surfaceType: data.surfaceType,
      measureAs: oneWall ? 'wall' : 'room',
      length: oneWall ? 0 : Number(data.length), // a single wall has no length
      width: Number(data.width),
      height,
      doors: 0, // counts are only used by older projects
      windows: 0,
      openings,
      coats: Number(data.coats),
    });

    state.estimate = null;

    // Clear the form, but keep the chosen method and surface (handy for line after line)
    const keepMethod = methodSelect.value;
    const keepSurface = surfaceSelect.value;
    form.reset();
    methodSelect.value = keepMethod;
    openingsBox.innerHTML = '';
    syncForm();
    surfaceSelect.value = keepSurface;
    drawRooms();
  };

  body.querySelector('#back').onclick = () => { state.step = 1; redraw(); };
  body.querySelector('#next').onclick = () => {
    if (state.rooms.length === 0) {
      showError(body, 'Add at least one area first.');
      return;
    }
    state.step = 3;
    redraw();
  };

  drawRooms();
}

// ---------- Step 3: Products (and colour bands) ----------

async function step3(body, redraw) {
  body.innerHTML = '<p class="muted">Loading products…</p>';

  // Ask the server which products can paint each surface type we need
  try {
    for (const surface of usedSurfaces()) {
      const data = await api('GET', `/products?surfaceType=${surface}`);
      state.productsBySurface[surface] = data.products;
    }
  } catch (error) {
    body.innerHTML = `<div class="alert error">${esc(error.message)}</div>`;
    return;
  }

  function picker(surface) {
    const products = state.productsBySurface[surface] || [];
    const anyUsable = products.some(isUsable);

    const options = products
      .map((p) => {
        let label = `${p.brand} ${p.name}`;
        if (!isUsable(p)) label += ' (not verified yet)';
        else if (!hasAllPrices(p)) label += ' (prices missing)';
        const selected = state.selected[surface] === p._id ? 'selected' : '';
        return `<option value="${p._id}" ${isUsable(p) ? '' : 'disabled'} ${selected}>${esc(label)}</option>`;
      })
      .join('');

    // The colour band box stays hidden until the chosen product has colour bands
    return `
      <div class="surface-pick" data-surface="${surface}">
        <label>${surfaceLabel(surface)}
          <select name="product_${surface}" required>
            <option value="">Select a product…</option>
            ${options}
          </select>
          ${anyUsable ? '' : '<span class="hint">No verified product for this surface yet.</span>'}
        </label>
        <label class="band-label" hidden>Colour band
          <select name="band_${surface}" disabled></select>
          <span class="band-info muted"></span>
        </label>
      </div>`;
  }

  body.innerHTML = `
    <h2>Step 3 — Products</h2>
    <p class="muted">Choose a paint for each surface type. Only products with a verified spreading rate can be used. Some products are priced by colour band, so pick the band that matches the colour.</p>
    <form id="form" class="form-grid">
      ${usedSurfaces().map(picker).join('')}
      <div id="error" class="full"></div>
      <div class="actions between full">
        <button type="button" class="btn" id="back">← Back</button>
        <button type="submit" class="btn primary">Next: Estimate →</button>
      </div>
    </form>`;

  const form = body.querySelector('#form');

  function currentProduct(surface) {
    const id = form.elements[`product_${surface}`].value;
    return (state.productsBySurface[surface] || []).find((p) => p._id === id);
  }

  // Shows the pack prices of the chosen band, e.g. "4L ₦13,713 · 20L ₦58,841"
  function showBandInfo(surface) {
    const product = currentProduct(surface);
    const bandName = form.elements[`band_${surface}`].value;
    const band = product && (product.colourBands || []).find((b) => b.name === bandName);
    const info = form.querySelector(`[data-surface="${surface}"] .band-info`);
    info.textContent = band
      ? band.packSizes
          .map((k) => `${k.litres}L ${typeof k.price === 'number' ? money(k.price) : 'no price'}`)
          .join(' · ')
      : '';
  }

  // Shows or hides the colour band box, depending on the chosen product
  function syncBand(surface) {
    const product = currentProduct(surface);
    const bands = product ? product.colourBands || [] : [];
    const label = form.querySelector(`[data-surface="${surface}"] .band-label`);
    const select = form.elements[`band_${surface}`];

    if (bands.length === 0) {
      label.hidden = true;
      select.disabled = true; // disabled boxes are left out of the form data
      select.required = false;
      select.innerHTML = '';
      showBandInfo(surface);
      return;
    }

    const wanted = select.value || state.bands[surface] || '';
    select.innerHTML =
      '<option value="">Select a colour band…</option>' +
      bands
        .map(
          (b) =>
            `<option value="${esc(b.name)}" ${b.name === wanted ? 'selected' : ''}>${esc(b.name)}</option>`
        )
        .join('');
    label.hidden = false;
    select.disabled = false;
    select.required = true;
    showBandInfo(surface);
  }

  usedSurfaces().forEach(syncBand); // sets up bands when editing a saved project

  form.addEventListener('change', (e) => {
    const name = e.target.name || '';
    if (name.startsWith('product_')) syncBand(name.slice('product_'.length));
    else if (name.startsWith('band_')) showBandInfo(name.slice('band_'.length));
  });

  body.querySelector('#back').onclick = () => { state.step = 2; redraw(); };

  form.onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    state.selected = {};
    state.bands = {};
    for (const surface of usedSurfaces()) {
      state.selected[surface] = data[`product_${surface}`];
      state.bands[surface] = data[`band_${surface}`] || '';
    }
    state.estimate = null;
    state.step = 4;
    redraw();
  };
}

// ---------- Step 4: Estimate ----------

function readSettings(form) {
  const data = Object.fromEntries(new FormData(form));
  return {
    wastagePercentage: Number(data.wastagePercentage) || 0,
    labourCost: Number(data.labourCost) || 0,
    sundriesCost: Number(data.sundriesCost) || 0,
  };
}

// Sends the inputs to the server and shows what comes back.
// NOTE: no maths here. The calculation engine on the server does it all.
async function calculate(body) {
  const results = body.querySelector('#results');
  state.settings = readSettings(body.querySelector('#costs'));
  state.calculatedWith = JSON.stringify(state.settings);
  results.innerHTML = '<p class="muted">Calculating…</p>';

  try {
    const data = await api('POST', '/estimates/calculate', buildPayload());
    state.estimate = data.estimate;
    results.innerHTML = estimateHtml(data.estimate);
  } catch (error) {
    state.estimate = null;
    results.innerHTML = `<div class="alert error">${esc(error.message)}</div>`;
  }
}

function estimateHtml(est) {
  const t = est.totals;

  const roomRows = est.rooms
    .map(
      (r) => `
      <tr>
        <td>${esc(r.name)}</td>
        <td>${surfaceLabel(r.surfaceType)}</td>
        <td class="num">${r.grossArea}</td>
        <td class="num">${r.deductions}</td>
        <td class="num">${r.netArea}</td>
        <td class="num">${r.coats}</td>
        <td class="num">${r.litresBeforeWastage}</td>
      </tr>`
    )
    .join('');

  const materialRows = est.materials
    .map(
      (m) => `
      <tr>
        <td>${esc(m.brand)} ${esc(m.name)}</td>
        <td class="num">${m.spreadingRate}</td>
        <td class="num">${m.litresWithWastage} L<br><span class="muted">incl. ${m.wastagePercentage}% wastage</span></td>
        <td>${m.packs.map((p) => `${p.quantity} × ${p.litres}L`).join(', ')}<br><span class="muted">${m.litresPurchased} L bought</span></td>
        <td class="num">${money(m.cost)}</td>
      </tr>`
    )
    .join('');

  return `
    ${est.warnings.map((w) => `<div class="alert warn">${esc(w)}</div>`).join('')}

    <h3>Measurements</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Area</th><th>Surface</th><th class="num">Gross m²</th><th class="num">Openings m²</th><th class="num">Net m²</th><th class="num">Coats</th><th class="num">Litres</th></tr></thead>
      <tbody>${roomRows}</tbody>
    </table></div>

    <h3>Paint to buy</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>Product</th><th class="num">m² per litre</th><th class="num">Litres needed</th><th>Tins</th><th class="num">Cost</th></tr></thead>
      <tbody>${materialRows}</tbody>
    </table></div>

    <table class="totals">
      <tr><td>Materials</td><td class="num">${money(t.totalMaterialCost)}</td></tr>
      <tr><td>Labour</td><td class="num">${money(t.labourCost)}</td></tr>
      <tr><td>Sundries</td><td class="num">${money(t.sundriesCost)}</td></tr>
      <tr class="grand"><td>Project total</td><td class="num">${money(t.totalProjectCost)}</td></tr>
    </table>`;
}

function step4(body, redraw) {
  const s = state.settings;

  body.innerHTML = `
    <h2>Step 4 — Estimate</h2>
    <form id="costs" class="form-grid">
      <label>Wastage allowance (%)<input name="wastagePercentage" type="number" min="0" step="1" value="${s.wastagePercentage}"></label>
      <label>Labour cost (₦)<input name="labourCost" type="number" min="0" step="any" value="${s.labourCost}"></label>
      <label>Sundries cost (₦)<input name="sundriesCost" type="number" min="0" step="any" value="${s.sundriesCost}"></label>
      <div class="actions"><button class="btn" type="submit">Recalculate</button></div>
    </form>

    <div id="results"></div>
    <div id="error"></div>
    <div class="actions between">
      <button class="btn" id="back">← Back</button>
      <button class="btn primary" id="next">Next: Quotation →</button>
    </div>`;

  const form = body.querySelector('#costs');
  form.onsubmit = (e) => { e.preventDefault(); calculate(body); };

  body.querySelector('#back').onclick = () => { state.step = 3; redraw(); };
  body.querySelector('#next').onclick = () => {
    const current = JSON.stringify(readSettings(form));
    if (!state.estimate || current !== state.calculatedWith) {
      showError(body, 'Click Recalculate first, so the estimate matches the numbers above.');
      return;
    }
    state.step = 5;
    redraw();
  };

  calculate(body); // calculate straight away when this step opens
}

// ---------- Step 5: Quotation ----------

function step5(body, redraw) {
  // Already created: show the success message
  if (state.quotation) {
    const q = state.quotation;
    body.innerHTML = `
      <h2>Step 5 — Quotation</h2>
      <div class="alert success">Quotation <strong>${esc(q.quotationNumber)}</strong> created for ${esc(q.clientName)}.</div>
      <div class="actions">
        <a class="btn primary" href="#/quotations/${q._id}">View / print quotation</a>
        <a class="btn" href="#/projects">Back to projects</a>
        <button class="btn" id="new">Start a new estimate</button>
      </div>`;
    body.querySelector('#new').onclick = () => { state = freshState(); redraw(); };
    return;
  }

  const total = state.estimate.totals.totalProjectCost;

  body.innerHTML = `
    <h2>Step 5 — Quotation</h2>
    <p>Client: <strong>${esc(state.project.clientName)}</strong> · Project total: <strong>${money(total)}</strong></p>
    ${
      state.fromEdit
        ? '<p class="muted">This saves your changes to the project and creates a <strong>new</strong> quotation. Quotations you made before stay exactly as they were.</p>'
        : ''
    }
    ${total === null ? '<div class="alert warn">A quotation needs a price for every pack. Some products have no prices yet.</div>' : ''}
    <form id="form" class="form-grid">
      <label>Valid for (days)<input name="validDays" type="number" min="1" value="14"></label>
      <label class="full">Notes / payment terms
        <textarea name="notes" rows="3" placeholder="e.g. 60% deposit before work starts, balance on completion."></textarea>
      </label>
      <div id="error" class="full"></div>
      <div class="actions between full">
        <button type="button" class="btn" id="back">← Back</button>
        <button type="submit" class="btn primary" ${total === null ? 'disabled' : ''}>Save project &amp; create quotation</button>
      </div>
    </form>`;

  body.querySelector('#back').onclick = () => { state.step = 4; redraw(); };

  body.querySelector('#form').onsubmit = async (e) => {
    e.preventDefault();
    const button = e.target.querySelector('button[type=submit]');
    button.disabled = true;

    try {
      // 1. Save the project (or update it if we saved it before)
      const projectBody = { ...state.project, ...buildPayload() };
      if (state.projectId) {
        await api('PUT', `/projects/${state.projectId}`, projectBody);
      } else {
        const created = await api('POST', '/projects', projectBody);
        state.projectId = created.project._id;
      }

      // 2. Turn it into a quotation
      const form = Object.fromEntries(new FormData(e.target));
      const made = await api('POST', `/projects/${state.projectId}/quotation`, {
        validDays: Number(form.validDays) || 14,
        notes: form.notes,
      });

      state.quotation = made.quotation;
      redraw();
    } catch (error) {
      showError(body, error.message);
      button.disabled = false;
    }
  };
}