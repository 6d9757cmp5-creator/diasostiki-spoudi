import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { videoUrls,imageInventory,validatePlan,checkpointStatus } from './academic-preflight.mjs';
const plan=JSON.parse(readFileSync(new URL('./academic-preflight-plan.json',import.meta.url)));
test('plan dependencies and checkpoint fail closed',()=>{
 assert.equal(validatePlan(plan),true);
 assert.throws(()=>checkpointStatus(plan,{fingerprint:'old',records:{}},'new'),/revision/);
 assert.throws(()=>checkpointStatus(plan,{fingerprint:'x',records:{inventory:{status:'reviewed'}}},'x'),/evidence/);
 assert.throws(()=>checkpointStatus(plan,{fingerprint:'x',records:{sources:{status:'reviewed'}}},'x'),/dependency/);
 const initial=checkpointStatus(plan,{fingerprint:'x',records:{}},'x');
 assert.deepEqual(initial.ready,['inventory']);assert.equal(initial.releaseAuthorized,false);
 const next=checkpointStatus(plan,{fingerprint:'x',records:{inventory:{status:'reviewed',reviewer:'reviewer',evidence:'inventory.json',evidenceSha256:'a'.repeat(64)}}},'x');
 assert.deepEqual(next.ready,['sources','blueprint-contract','technical-preflight']);
});
test('deduplicates literal video URLs without evaluating source',()=>{
 assert.deepEqual(videoUrls('{"a":"https://example.org/a.mp4","b":"https://example.org/a.mp4","c":"https://example.org/b.mp4"}'),['https://example.org/a.mp4','https://example.org/b.mp4']);
});
test('missing files and references are reported, not approved',()=>{
 const r=imageInventory({assets:{a:{localPath:'assets/a.svg'},b:{localPath:'assets/b.svg'}},placements:{c:['a','unknown']}},new Set(['site/assets/a.svg']));
 assert.deepEqual(r,{assets:2,chapters:1,missingFiles:['b'],missingAssets:[{chapter:'c',id:'unknown'}]});
});
