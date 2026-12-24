const test = require('node:test');
const assert = require('node:assert');
const { calculateRoomArea } = require('../src/services/calculationEngine');

// Round to 2 decimals so tiny floating-point errors don't fail the tests
function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const options = { doorAreaM2: 2, windowAreaM2: 1.5 };
const wall = { name: 'Bedroom', length: 4, width: 3, height: 2.7, surfaceType: 'interior_wall' };

test('other opening: a named opening is deducted by its own size', () => {
  const room = {
    ...wall,
    openings: [{ kind: 'other', label: 'Arch', width: 1, height: 2.2, quantity: 1 }], // 2.2
  };
  const result = calculateRoomArea(room, options);
  assert.strictEqual(round2(result.deductions), 2.2);
  assert.strictEqual(round2(result.netArea), 35.6); // 37.8 - 2.2
});

test('a door, a window and another opening add up together', () => {
  const room = {
    ...wall,
    openings: [
      { kind: 'door', width: 0.9, height: 2.1, quantity: 1 }, // 1.89
      { kind: 'window', width: 1.2, height: 1.2, quantity: 2 }, // 2.88
      { kind: 'other', label: 'Arch', width: 1, height: 2.2, quantity: 1 }, // 2.2
    ],
  };
  const result = calculateRoomArea(room, options);
  assert.strictEqual(round2(result.deductions), 6.97);
  assert.strictEqual(round2(result.netArea), 30.83);
});

test('other opening: its name is used in the error message', () => {
  const room = {
    ...wall,
    openings: [{ kind: 'other', label: 'Arch', width: 1, height: 3, quantity: 1 }],
  };
  assert.throws(() => calculateRoomArea(room, options), /Arch is taller than the wall/);
});

test('an unknown kind of opening is refused', () => {
  const room = {
    ...wall,
    openings: [{ kind: 'garage', width: 1, height: 1, quantity: 1 }],
  };
  assert.throws(() => calculateRoomArea(room, options), /a door, a window or another opening/);
});