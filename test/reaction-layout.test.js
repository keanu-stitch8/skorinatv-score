import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hostSlots } from '../src/modules/reaction/lib/reaction-layout.js';

test('host labels sit below the camera centre with the original artwork gaps and a 400 px limit', () => {
  assert.deepEqual(hostSlots([{ x: 239, y: 343, width: 761, height: 1194 }]), [
    { x: 619.5, name: { y: 1571, maxWidth: 400 }, ig: { y: 1632, maxWidth: 400 } },
  ]);
});

test('narrow cameras limit both labels to 53% of their width', () => {
  const [slot] = hostSlots([{ x: 120, y: 170, width: 500, height: 600 }]);
  assert.equal(slot.name.maxWidth, 265);
  assert.equal(slot.ig.maxWidth, 265);
});
