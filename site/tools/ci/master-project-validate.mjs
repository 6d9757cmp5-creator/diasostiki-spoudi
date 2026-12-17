import fs from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.argv[2] || new URL('../..', import.meta.url).pathname);
const read = async name => JSON.parse(await fs.readFile(path.join(root, 'docs', 'master-project', name), 'utf8'));
const fail = message => { throw new Error(message); };

export async function validateMasterProject(projectRoot = root) {
  const dir = path.join(projectRoot, 'docs', 'master-project');
  const [manifest, crosswalk, registry, deprecation] = await Promise.all(['manifest.json', 'crosswalk.json', 'validation-registry.json', 'deprecation-map.json'].map(name => fs.readFile(path.join(dir, name), 'utf8').then(JSON.parse)));
  if (manifest.schemaVersion !== 1 || crosswalk.schemaVersion !== 1 || registry.schemaVersion !== 1 || deprecation.schemaVersion !== 1) fail('schemaVersion must be 1');
  if (manifest.sections.length !== 11) fail('Master Project must contain sections 00–10');
  const ids = [...manifest.sections.map(x => `section:${x.id}`), ...manifest.projections.map(x => `projection:${x.id}`), ...crosswalk.items.map(x => x.id), ...registry.records.map(x => x.id), ...deprecation.records.map(x => x.id)];
  if (new Set(ids).size !== ids.length) fail('duplicate Master Project IDs');
  const relationSet = new Set(crosswalk.relations);
  for (const item of crosswalk.items) { if (!relationSet.has(item.relation)) fail(`unknown relation: ${item.id}`); if (!item.sourcePath || !item.locator || !item.status) fail(`incomplete crosswalk record: ${item.id}`); }
  for (const record of registry.records) { for (const field of ['id', 'kind', 'subject', 'status', 'source', 'claim', 'owner', 'limitation', 'version', 'jurisdiction']) if (!(field in record)) fail(`missing validation field ${field}: ${record.id}`); }
  for (const record of deprecation.records) if (!['keep', 'compatibility', 'hidden', 'sunset', 'retired', 'forbidden'].includes(record.state)) fail(`invalid deprecation state: ${record.id}`);
  return { sections: manifest.sections.length, projections: manifest.projections.length, crosswalkItems: crosswalk.items.length, validationRecords: registry.records.length, deprecations: deprecation.records.length };
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}`) console.log(JSON.stringify(await validateMasterProject(), null, 2));
