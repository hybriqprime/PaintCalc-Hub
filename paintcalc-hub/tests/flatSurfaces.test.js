const test = require('node:test');
const assert = require('node:assert');
const { calculateRoomArea, calculateEstimate } = require('../src/services/calculationEngine');
const { SURFACE_TYPES } = require('../src/config/surfaceTypes');

// Round to 2 decimals so tiny floating-point errors don't fail the tests
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const options = { doorAreaM2: 2, windowAreaM2: 1.5 };

test('floor is a supported surface type', () => {
  assert.ok(SURFACE_TYPES.includes('floor'));
});

test('floor area: length × width, nothing deducted', () => {
  const floor = { name: 'Hall floor', length: 5, width: 4, surfaceType: 'floor' };
  const result = calculateRoomArea(floor, options);
  assert.strictEqual(round2(result.grossArea), 20);
  assert.strictEqual(result.deductions, 0);
  assert.strictEqual(round2(result.netArea), 20);
});

test('a floor and a ceiling of the same size have the same area', () => {
  const size = { name: 'Room', length: 4, width: 3 };
  const floor = calculateRoomArea({ ...size, surfaceType: 'floor' }, options);
  const ceiling = calculateRoomArea({ ...size, surfaceType: 'ceiling' }, options);
  assert.strictEqual(round2(floor.netArea), round2(ceiling.netArea));
});

test('a floor can be estimated with a product that is set up for floors', () => {
  // FAKE product for testing only. Not real paint data.
  const floorPaint = {
    _id: 'test-floor',
    brand: 'TestBrand',
    name: 'TestFloorPaint',
    surfaceTypes: ['floor'],
    spreadingRate: 10,
    isVerified: true,
    active: true,
    packSizes: [
      { litres: 1, price: 1000 },
      { litres: 4, price: 3500 },
      { litres: 20, price: 15000 },
    ],
  };

  const estimate = calculateEstimate({
    rooms: [{ name: 'Hall floor', length: 5, width: 4, surfaceType: 'floor', coats: 2 }],
    productsBySurface: { floor: floorPaint },
    ...options,
  });

  // 20 m² × 2 coats ÷ 10 = 4 L; +10% = 4.4 L → 1 × 4L + 1 × 1L = ₦4,500
  assert.strictEqual(estimate.materials[0].litresWithWastage, 4.4);
  assert.strictEqual(estimate.totals.totalMaterialCost, 4500);
});