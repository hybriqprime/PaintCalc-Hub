'use strict';

// ---------- Small helper functions ----------

// Round to 2 decimal places (for display and money)
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// Turn a value into a number, or stop with a clear message
function toNumber(value, label) {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || Number.isNaN(n)) {
    throw new Error(`${label} must be a number`);
  }
  return n;
}

function positive(value, label) {
  const n = toNumber(value, label);
  if (n <= 0) throw new Error(`${label} must be greater than 0`);
  return n;
}

function nonNegative(value, label) {
  const n = toNumber(value, label);
  if (n < 0) throw new Error(`${label} cannot be negative`);
  return n;
}

// ---------- 1. Area calculators (one per kind of surface) ----------

const OPENING_KINDS = ['door', 'window', 'other'];

// Adds up the doors, windows and other openings listed one by one on a room.
// Each opening is { kind: 'door' | 'window' | 'other', label, width, height, quantity }
// in metres. Nothing is assumed: every opening brings its own size.
function calculateOpeningsArea(room, wallHeight) {
  const label = room.name || 'Room';
  let total = 0;

  for (const opening of room.openings || []) {
    if (!OPENING_KINDS.includes(opening.kind)) {
      throw new Error(`${label}: each opening must be a door, a window or another opening`);
    }

    // Doors and windows are named by their kind; other openings by the name typed in
    const name = opening.kind === 'other' ? opening.label || 'opening' : opening.kind;
    const width = positive(opening.width, `${label}: ${name} width`);
    const height = positive(opening.height, `${label}: ${name} height`);
    const quantity = positive(opening.quantity ?? 1, `${label}: ${name} quantity`);

    if (!Number.isInteger(quantity)) {
      throw new Error(`${label}: ${name} quantity must be a whole number`);
    }
    if (height > wallHeight) {
      const what = opening.kind === 'other' ? name : `a ${opening.kind}`;
      throw new Error(`${label}: ${what} is taller than the wall`);
    }
    total += width * height * quantity;
  }

  return total;
}

// Walls, minus doors and windows. Two ways to measure:
//   whole room (measureAs 'room'): 2 × (length + width) × height  = four walls
//   one wall   (measureAs 'wall'): width × height                 = a single wall
function calculateWallArea(room, { doorAreaM2, windowAreaM2 }) {
  const label = room.name || 'Room';
  const oneWall = room.measureAs === 'wall';

  // A single wall has no length: it is just width × height
  const length = oneWall ? 0 : positive(room.length, `${label}: length`);
  const width = positive(room.width, `${label}: width`);
  const height = positive(room.height, `${label}: height`);
  const doors = nonNegative(room.doors ?? 0, `${label}: doors`);
  const windows = nonNegative(room.windows ?? 0, `${label}: windows`);

  const grossArea = oneWall ? width * height : 2 * (length + width) * height;

  // Older projects: counts × the standard sizes. Newer ones: each opening measured.
  // Both are added, so a room can use either (or both).
  const countedDeductions = doors * doorAreaM2 + windows * windowAreaM2;
  const deductions = countedDeductions + calculateOpeningsArea(room, height);
  const netArea = grossArea - deductions;

  if (netArea <= 0) {
    throw new Error(`${label}: doors and windows take up more than the wall area`);
  }
  return { grossArea, deductions, netArea };
}

// Floor or ceiling: length × width (nothing to deduct)
function calculateFlatArea(room) {
  const label = room.name || 'Room';
  const length = positive(room.length, `${label}: length`);
  const width = positive(room.width, `${label}: width`);
  const grossArea = length * width;
  return { grossArea, deductions: 0, netArea: grossArea };
}

// Which calculator to use for each surface type.
// To add a new surface type, add one line here.
const AREA_CALCULATORS = {
  interior_wall: calculateWallArea,
  exterior_wall: calculateWallArea,
  ceiling: calculateFlatArea,
  floor: calculateFlatArea,
};

function calculateRoomArea(room, options) {
  const calculator = AREA_CALCULATORS[room.surfaceType];
  if (!calculator) {
    throw new Error(`${room.name || 'Room'}: unsupported surface type "${room.surfaceType}"`);
  }
  return calculator(room, options);
}

// ---------- 2. Paint quantity ----------

// litres = area × coats ÷ spreading rate
function calculatePaintLitres(netArea, coats, spreadingRate) {
  return (netArea * coats) / spreadingRate;
}

// litres × (1 + wastage%)   e.g. 10 means 10%
function applyWastage(litres, wastagePercentage) {
  return litres * (1 + wastagePercentage / 100);
}

// ---------- 3. Convert litres into real tins ----------

// Finds the combination of tins that covers AT LEAST the litres needed.
//  - If every pack has a price: picks the CHEAPEST combination.
//  - If prices are missing: picks the combination with the LEAST excess paint.
// It works in hundredths of a litre so we avoid decimal errors.
function convertLitresToPacks(litresNeeded, packSizes) {
  if (!packSizes || packSizes.length === 0) {
    throw new Error('This product has no pack sizes');
  }

  const SCALE = 100;
  const target = Math.ceil(Number((litresNeeded * SCALE).toFixed(6)));

  // Largest first, so when two options tie we prefer fewer, bigger tins
  const packs = packSizes
    .map((p) => ({
      litres: p.litres,
      price: typeof p.price === 'number' ? p.price : null,
      units: Math.round(p.litres * SCALE),
    }))
    .sort((a, b) => b.litres - a.litres);

  const allPriced = packs.every((p) => p.price !== null);
  const costOf = (pack) => (allPriced ? pack.price : pack.units);

  // best[i] = lowest cost to buy AT LEAST i units of paint
  const best = new Array(target + 1).fill(Infinity);
  const choice = new Array(target + 1).fill(-1); // which pack was added last
  best[0] = 0;

  for (let i = 1; i <= target; i++) {
    for (let k = 0; k < packs.length; k++) {
      const previous = Math.max(0, i - packs[k].units);
      const cost = best[previous] + costOf(packs[k]);
      if (cost < best[i]) {
        best[i] = cost;
        choice[i] = k;
      }
    }
  }

  // Walk backwards to count how many of each pack were chosen
  const counts = {};
  let i = target;
  while (i > 0) {
    const k = choice[i];
    counts[k] = (counts[k] || 0) + 1;
    i = Math.max(0, i - packs[k].units);
  }

  const chosen = Object.keys(counts).map((k) => {
    const pack = packs[k];
    const quantity = counts[k];
    return {
      litres: pack.litres,
      quantity,
      unitPrice: pack.price,
      lineTotal: allPriced ? round2(pack.price * quantity) : null,
    };
  });

  return {
    packs: chosen,
    litresPurchased: round2(chosen.reduce((sum, p) => sum + p.litres * p.quantity, 0)),
    cost: allPriced ? round2(chosen.reduce((sum, p) => sum + p.lineTotal, 0)) : null,
  };
}

// ---------- 4. Colour bands ----------

// Returns a plain copy of the product holding ONLY the fields the engine uses,
// with the pack prices of the chosen colour band.
//  - Product has no bands:           its normal packSizes are used.
//  - Product has bands, band chosen: that band's packs are used.
//  - Product has bands, none chosen: the default packSizes are used (and the
//    estimate warns about it). If there are no defaults, a band is required.
function applyColourBand(product, bandName) {
  const label = `${product.brand} ${product.name}`;
  const bands = product.colourBands || [];

  const base = {
    _id: product._id,
    brand: product.brand,
    name: product.name,
    active: product.active,
    surfaceTypes: product.surfaceTypes,
    spreadingRate: product.spreadingRate,
    isVerified: product.isVerified,
    colourBand: null,
    usingDefaultPrices: false,
  };

  if (bands.length === 0) {
    return { ...base, packSizes: product.packSizes };
  }

  if (!bandName) {
    if (!product.packSizes || product.packSizes.length === 0) {
      throw new Error(`${label}: choose a colour band`);
    }
    return { ...base, packSizes: product.packSizes, usingDefaultPrices: true };
  }

  const band = bands.find((b) => b.name === bandName);
  if (!band) {
    throw new Error(`${label}: colour band "${bandName}" was not found`);
  }
  return { ...base, packSizes: band.packSizes, colourBand: band.name };
}

// ---------- 5. Product safety check ----------

function assertProductUsable(product, surfaceType) {
  const name = `${product.brand} ${product.name}`;
  if (product.active === false) {
    throw new Error(`${name} is no longer active`);
  }
  if (!product.surfaceTypes.includes(surfaceType)) {
    throw new Error(`${name} is not set up for ${surfaceType.replace('_', ' ')}`);
  }
  if (product.isVerified !== true || !(product.spreadingRate > 0)) {
    throw new Error(`${name} does not have a verified spreading rate yet`);
  }
}

// ---------- 6. The full estimate ----------

/**
 * input = {
 *   rooms: [ { name, measureAs, length, width, height, openings, surfaceType, coats } ],
 *   productsBySurface: { interior_wall: <product>, ceiling: <product>, ... },
 *   coloursBySurface: { interior_wall: 'Light', ... },   (optional)
 *   wastagePercentage, doorAreaM2, windowAreaM2, labourCost, sundriesCost
 * }
 */
function calculateEstimate(input) {
  const wastagePercentage = nonNegative(input.wastagePercentage ?? 10, 'Wastage');
  const doorAreaM2 = nonNegative(input.doorAreaM2, 'Door area');
  const windowAreaM2 = nonNegative(input.windowAreaM2, 'Window area');
  const labourCost = nonNegative(input.labourCost ?? 0, 'Labour cost');
  const sundriesCost = nonNegative(input.sundriesCost ?? 0, 'Sundries cost');
  const coloursBySurface = input.coloursBySurface || {};

  if (!input.rooms || input.rooms.length === 0) {
    throw new Error('Add at least one room or area');
  }

  const roomResults = [];
  const productGroups = new Map(); // one entry per product AND colour band
  const warnings = [];

  for (const room of input.rooms) {
    const area = calculateRoomArea(room, { doorAreaM2, windowAreaM2 });
    const coats = positive(room.coats, `${room.name || 'Room'}: coats`);

    const chosen = input.productsBySurface[room.surfaceType];
    if (!chosen) {
      throw new Error(`No product selected for ${room.surfaceType.replace('_', ' ')}`);
    }

    // Pick the pack prices of the chosen colour band (if the product has bands)
    const product = applyColourBand(chosen, coloursBySurface[room.surfaceType]);
    assertProductUsable(product, room.surfaceType);

    const litres = calculatePaintLitres(area.netArea, coats, product.spreadingRate);

    roomResults.push({
      name: room.name,
      surfaceType: room.surfaceType,
      grossArea: round2(area.grossArea),
      deductions: round2(area.deductions),
      netArea: round2(area.netArea),
      coats,
      litresBeforeWastage: round2(litres),
    });

    // Add litres per PRODUCT + COLOUR BAND (not per room), so tins are bought
    // once for the whole job instead of rounding up room by room. The same
    // product in two different bands is bought and priced separately.
    const key = `${String(product._id ?? `${product.brand}-${product.name}`)}|${product.colourBand || ''}`;
    if (!productGroups.has(key)) {
      productGroups.set(key, { product, litres: 0, netArea: 0 });
      if (product.usingDefaultPrices) {
        warnings.push(
          `${product.brand} ${product.name}: no colour band chosen, so the default (highest) prices are used`
        );
      }
    }
    const group = productGroups.get(key);
    group.litres += litres;
    group.netArea += area.netArea;
  }

  const materials = [];

  for (const group of productGroups.values()) {
    const { product } = group;
    const litresWithWastage = applyWastage(group.litres, wastagePercentage);
    const packResult = convertLitresToPacks(litresWithWastage, product.packSizes);

    if (packResult.cost === null) {
      warnings.push(`${product.brand} ${product.name}: pack prices are missing, so cost cannot be calculated`);
    }

    materials.push({
      productId: product._id ?? null,
      brand: product.brand,
      // Shown on the estimate and the quotation, e.g. "Caplux Emulsion (Light)"
      name: product.colourBand ? `${product.name} (${product.colourBand})` : product.name,
      colourBand: product.colourBand,
      spreadingRate: product.spreadingRate,
      netArea: round2(group.netArea),
      litresBeforeWastage: round2(group.litres),
      wastagePercentage,
      litresWithWastage: round2(litresWithWastage),
      packs: packResult.packs,
      litresPurchased: packResult.litresPurchased,
      cost: packResult.cost,
    });
  }

  const allMaterialsPriced = materials.every((m) => m.cost !== null);
  const totalMaterialCost = allMaterialsPriced
    ? round2(materials.reduce((sum, m) => sum + m.cost, 0))
    : null;

  const totalProjectCost =
    totalMaterialCost === null ? null : round2(totalMaterialCost + labourCost + sundriesCost);

  return {
    rooms: roomResults,
    materials,
    totals: { totalMaterialCost, labourCost, sundriesCost, totalProjectCost },
    warnings,
  };
}

module.exports = {
  calculateRoomArea,
  calculatePaintLitres,
  applyWastage,
  convertLitresToPacks,
  applyColourBand,
  calculateEstimate,
};