const test = require('node:test');
const assert = require('node:assert');
const {
  calculateRoomArea,
  convertLitresToPacks,
  calculateEstimate,
} = require('../src/services/calculationEngine');

// Round to 2 decimals so tiny floating-point errors don't fail the tests
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// FAKE product for testing only. Not real paint data.
const fakeProduct = {
  _id: 'test-1',
  brand: 'TestBrand',
  name: 'TestPaint',
  surfaceTypes: ['interior_wall', 'ceiling'],
  spreadingRate: 10,
  isVerified: true,
  active: true,
  packSizes: [
    { litres: 1, price: 1000 },
    { litres: 4, price: 3500 },
    { litres: 20, price: 15000 },
  ],
};

const options = { doorAreaM2: 2, windowAreaM2: 1.5 };

test('wall area: 2 × (L + W) × H minus doors and windows', () => {
  const room = { name: 'Bedroom', length: 4, width: 3, height: 2.7, doors: 1, windows: 2, surfaceType: 'interior_wall' };
  const result = calculateRoomArea(room, options);
  assert.strictEqual(round2(result.grossArea), 37.8);
  assert.strictEqual(round2(result.deductions), 5);
  assert.strictEqual(round2(result.netArea), 32.8);
});

test('ceiling area: length × width', () => {
  const room = { name: 'Bedroom', length: 4, width: 3, surfaceType: 'ceiling' };
  assert.strictEqual(round2(calculateRoomArea(room, options).netArea), 12);
});

test('pack conversion picks the cheapest combination covering the litres', () => {
  // Need 7.216 L → 2 × 4L (8 L, ₦7000) beats 8 × 1L (₦8000) and 1 × 20L (₦15000)
  const result = convertLitresToPacks(7.216, fakeProduct.packSizes);
  assert.deepStrictEqual(result.packs.map((p) => [p.litres, p.quantity]), [[4, 2]]);
  assert.strictEqual(result.cost, 7000);
});

test('full estimate works end to end', () => {
  const estimate = calculateEstimate({
    rooms: [{ name: 'Bedroom', length: 4, width: 3, height: 2.7, doors: 1, windows: 2, surfaceType: 'interior_wall', coats: 2 }],
    productsBySurface: { interior_wall: fakeProduct },
    wastagePercentage: 10,
    ...options,
    labourCost: 20000,
    sundriesCost: 5000,
  });
  // 32.8 m² × 2 coats ÷ 10 = 6.56 L; +10% = 7.216 L
  assert.strictEqual(estimate.materials[0].litresWithWastage, 7.22);
  assert.strictEqual(estimate.totals.totalMaterialCost, 7000);
  assert.strictEqual(estimate.totals.totalProjectCost, 32000);
});

test('refuses a product with no verified spreading rate', () => {
  const unverified = { ...fakeProduct, spreadingRate: null, isVerified: false };
  assert.throws(
    () =>
      calculateEstimate({
        rooms: [{ name: 'Hall', length: 4, width: 3, height: 2.7, surfaceType: 'interior_wall', coats: 2 }],
        productsBySurface: { interior_wall: unverified },
        ...options,
      }),
    /verified spreading rate/
  );
});

test('missing pack prices give litres and packs but no cost', () => {
  const noPrices = { ...fakeProduct, packSizes: [{ litres: 1 }, { litres: 4 }] };
  const estimate = calculateEstimate({
    rooms: [{ name: 'Hall', length: 4, width: 3, height: 2.7, surfaceType: 'interior_wall', coats: 2 }],
    productsBySurface: { interior_wall: noPrices },
    ...options,
  });
  assert.strictEqual(estimate.totals.totalProjectCost, null);
  assert.strictEqual(estimate.warnings.length, 1);
});