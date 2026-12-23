import test from 'node:test';
import assert from 'node:assert/strict';
import { arteryMesh } from './artery-mesh.mjs';

test('cutaway has finite positions, unit normals and a narrower centre', () => {
  const mesh = arteryMesh();
  assert.ok(mesh.length > 0 && mesh.length % 27 === 0);
  assert.ok(mesh.every(Number.isFinite));
  let centre = Infinity, end = Infinity;
  for (let i = 0; i < mesh.length; i += 9) {
    const [x, y, z, nx, ny, nz] = mesh.subarray(i, i + 6);
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-5);
    assert.ok(z <= 1e-6);
    if (x === 0) centre = Math.min(centre, Math.hypot(y, z));
    if (Math.abs(x) === 2) end = Math.min(end, Math.hypot(y, z));
  }
  assert.ok(centre > 0 && centre < end && end < 0.86);
});
