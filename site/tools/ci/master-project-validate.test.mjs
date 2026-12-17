import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { validateMasterProject } from './master-project-validate.mjs';

test('Master Project registries are internally complete and unique', async () => {
  const result = await validateMasterProject(path.resolve(import.meta.dirname, '../..'));
  assert.deepEqual(result, { sections: 11, projections: 4, crosswalkItems: 4, validationRecords: 4, deprecations: 3 });
});
