// Public names only, for corrections on devices without the 3D renderer.
// Run after rebuilding the viewer. Changing geometry needs an explicit
// migration of existing receipts, never a new meaning for an old code.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { atlasCode } from '../../../services/report/atlas-points.mjs';

export const viewer = new URL('../../../ui-tools/anatomy-3d/exploded/index.html',import.meta.url);
export const output = new URL('../atlas-labels.json',import.meta.url);

export function catalogue(html) {
  const block = id => JSON.parse(html.split('id="'+id+'">')[1].split('</script>')[0]);
  const atlas = block('atlas');
  const geo = block('geo').parts;
  const lobes = block('lobes').parts;
  const parts = html.split('const P={')[1].split('};')[0];
  const names = new Map([...parts.matchAll(/^\s*(\w+):\['([^']+)'/gm)].map(([,id,name]) => [id,name]));
  const labels = {};
  const identity = [];
  function add(key,label,reference) {
    if (!label || Object.hasOwn(labels,key) || !atlasCode(key)) throw Error('Invalid viewer key ' + key);
    labels[key] = label;
    identity.push([key,reference]);
  }
  const seen = new Set();
  for (const [i,p] of atlas.parts.entries()) {
    const name = p[0]+p.slice(9,12)+p.slice(12,15);
    if (seen.has(name)) continue;
    seen.add(name);
    add(i,p[1],p.slice(2,9));
  }
  atlas.female.forEach((p,i) => add(100000+i,p[1],p.slice(2,9)));
  for (const p of geo) if (p.id !== 'skin') add(p.id,names.get(p.id),p.id);
  for (const set of ['lungs','liver']) {
    lobes.filter(p => p.set === set).forEach((p,i) => add(set+i,p.name,p.en));
  }
  const stamp = createHash('sha256').update(JSON.stringify([atlas.base,atlas.chunks,identity])).digest('hex');
  return {labels,stamp,identity};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {labels,stamp} = catalogue(readFileSync(viewer,'utf8'));
  if (stamp !== 'd5144b61c82326229ea100876aba524ed379d529c98299bc5c04be24bbffb043') throw Error('Check atlas edition: '+stamp);
  writeFileSync(output,JSON.stringify(labels,null,1)+'\n');
}
