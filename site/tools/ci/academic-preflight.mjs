import { readFileSync, existsSync, lstatSync, realpathSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve, relative, isAbsolute, sep, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trustedExecutable } from './trusted-executables.mjs';

export const sha256 = value => createHash('sha256').update(value).digest('hex');
export function videoUrls(text) {
  // Extract literal public MP4 URLs only; never execute browser source.
  return [...new Set([...text.matchAll(/https:\/\/[^"\s\\<>]+\.mp4(?=["'\s,}])/gi)].map(m => m[0]))].sort();
}
export function imageInventory(registry, tracked) {
  const assets = Object.entries(registry.assets || {});
  const placements = Object.entries(registry.placements || {});
  const missingFiles = assets.filter(([,a]) => !a.localPath || !tracked.has('site/' + a.localPath)).map(([id]) => id);
  const missingAssets = placements.flatMap(([chapter, ids]) => {
    if (!Array.isArray(ids)) throw Error('Invalid image placement: ' + chapter);
    return ids.filter(id => !Object.hasOwn(registry.assets,id)).map(id => ({chapter,id}));
  });
  return {assets:assets.length, chapters:placements.length, missingFiles, missingAssets};
}
export function validatePlan(plan) {
  const ids = new Set(plan.tasks.map(t => t.id));
  if (ids.size !== plan.tasks.length) throw Error('Duplicate task IDs');
  const seen = new Set();
  for (const t of plan.tasks) {
    if (!['small','medium','large'].includes(t.size) || !['partial','missing'].includes(t.initial)) throw Error('Invalid task metadata');
    if (!t.accept || !t.depends.every(d => seen.has(d))) throw Error('Missing or out-of-order dependency: ' + t.id);
    seen.add(t.id);
  }
  return true;
}
export function checkpointStatus(plan, checkpoint, fingerprint) {
  validatePlan(plan);
  if (!checkpoint || checkpoint.fingerprint !== fingerprint) throw Error('Checkpoint does not match exact input revision');
  const records = checkpoint.records;
  if (!records || typeof records !== 'object' || Array.isArray(records)) throw Error('Invalid checkpoint records');
  const accepted = new Set(), tasks = new Set(plan.tasks.map(t => t.id));
  for (const id of Object.keys(records)) if (!tasks.has(id)) throw Error('Unknown task: ' + id);
  for (const t of plan.tasks) {
    const r = records[t.id];
    if (!r) continue;
    if (!['pending','blocked','reviewed'].includes(r.status)) throw Error('Invalid status: ' + t.id);
    if (r.status === 'reviewed') {
      if (!t.depends.every(d => accepted.has(d))) throw Error('Unreviewed dependency: ' + t.id);
      if (typeof r.evidence !== 'string' || !r.evidence.trim() || typeof r.reviewer !== 'string' || !r.reviewer.trim() || !/^[a-f0-9]{64}$/.test(r.evidenceSha256 || '')) throw Error('Missing evidence reference, digest or reviewer: ' + t.id);
      accepted.add(t.id);
    }
  }
  const rank = {small:0,medium:1,large:2};
  const ready = plan.tasks.filter(t => !accepted.has(t.id) && records[t.id]?.status !== 'blocked' && t.depends.every(d => accepted.has(d))).sort((a,b) => rank[a.size]-rank[b.size] || Number(a.initial==='missing')-Number(b.initial==='missing')).map(t => t.id);
  return {recordedReviewed:accepted.size,total:plan.tasks.length,ready,blocked:plan.tasks.filter(t=>records[t.id]?.status==='blocked').map(t=>t.id),releaseAuthorized:false, note:'Evidence references are structural checks only; actual evidence and release gates require independent verification.'};
}
function inside(root,p) {
  const rel=relative(root,p);
  return !rel || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..'+sep));
}
function main() {
  const root=realpathSync(fileURLToPath(new URL('../../../',import.meta.url)));
  const args=process.argv.slice(2);
  if (args.length!==2 || args[0]!=='--out') throw Error('Usage: node site/tools/ci/academic-preflight.mjs --out /absolute/external-directory');
  const out=resolve(args[1]);
  if (inside(root,out)) throw Error('Output must be outside checkout');
  // Check nearest existing ancestor before mkdir, then canonical destination.
  let ancestor=out;
  while (!existsSync(ancestor)) ancestor=dirname(ancestor);
  if (inside(root,realpathSync(ancestor))) throw Error('Output resolves into checkout');
  mkdirSync(out,{recursive:true,mode:0o700});
  if (inside(root,realpathSync(out))) throw Error('Output resolves into checkout');
  const git=(...args)=>execFileSync(trustedExecutable('git'),args,{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
  if (git('status','--porcelain','--untracked-files=all').trim()) throw Error('Use a clean checkout');
  const revision=git('rev-parse','HEAD').trim();
  const tracked=new Set(git('ls-files','-z').split('\0').filter(Boolean));
  const read=p=>{if(!tracked.has(p))throw Error('Missing tracked input: '+p);const f=resolve(root,p);if(!inside(root,realpathSync(f))||!lstatSync(f).isFile())throw Error('Unsafe input: '+p);return readFileSync(f);};
  const planPath='site/tools/ci/academic-preflight-plan.json';
  const plan=JSON.parse(read(planPath));validatePlan(plan);
  const paths=[...new Set([planPath,...plan.policies,...plan.sources.map(s=>s.path),...plan.tracks.flatMap(t=>t.canonical),'site/app/exams/saek-videos.js'])].sort();
  const inputs=paths.map(path=>({path,sha256:sha256(read(path))}));
  const fingerprint=sha256(JSON.stringify({revision,inputs}));
  const media=[...tracked].filter(p=>/\.(png|jpe?g|webp|svg|gif|avif|mp4|webm|mov|m4v|glb|gltf)$/i.test(p)).sort().map(path=>({path,bytes:lstatSync(resolve(root,path)).size}));
  const images=imageInventory(JSON.parse(read('site/content/saek/image-review-2026.json')),tracked);
  const videos=videoUrls(read('site/app/exams/saek-videos.js').toString('utf8'));
  if (!videos.length || !images.assets || !images.chapters) throw Error('Empty media catalog');
  const checkpointPath=resolve(out,'checkpoint.json');
  function atomic(name,value) {
    const path=resolve(out,name), tmp=path+'.'+process.pid+'.tmp';
    writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
    renameSync(tmp,path);
  }
  let checkpoint={fingerprint,records:{}};
  if(existsSync(checkpointPath)) {
    if(!lstatSync(checkpointPath).isFile())throw Error('Unsafe checkpoint');
    checkpoint=JSON.parse(readFileSync(checkpointPath,'utf8'));
  } else atomic('checkpoint.json',checkpoint);
  const status=checkpointStatus(plan,checkpoint,fingerprint);
  const report={revision,fingerprint,inputs,images,externalVideoUrls:videos,media,mediaBytes:media.reduce((s,m)=>s+m.bytes,0),status,technicalInventoryOnly:true};
  atomic('inventory.json',report);
  console.log(JSON.stringify({revision,images,externalVideos:videos.length,trackedMedia:media.length,status},null,2));
  if(images.missingFiles.length||images.missingAssets.length)process.exitCode=1;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
