/* Builds ui-tools/anatomy-3d/exploded/photo/ : the photographic skins of the whole organs in the first view.
   One-off authoring tool, not run by CI. Copy next to node_modules (npm i meshoptimizer), set EKAB_HERE to this folder
   EKAB_SRC to a folder with the five source files and EKAB_PYTHON to the full path of a Python with Pillow.
   Sources, all CC BY 4.0 (author and licence are written inside each file):
     heart.glb      neshallads        https://sketchfab.com/3d-models/3f8072336ce94d18b3d0d055a1ece089
     kidneys.glb    neshallads        https://sketchfab.com/3d-models/e1476ceb1e3b4412af5418eee9c5ed08
     lungs.glb      neshallads        https://sketchfab.com/3d-models/ce09f4099a68467880f46e61eb9a3531
     brain.glb      maheshshinde777   https://sketchfab.com/3d-models/735ca31a3b22433281e6fa9606792faa
     intestines.glb antonia.sundberg  https://sketchfab.com/3d-models/8a1ca8e3ca224cdeb9264674416bde38 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {MeshoptSimplifier} from 'meshoptimizer';
await MeshoptSimplifier.ready;
const HERE=process.env.EKAB_HERE?pathToFileURL(path.resolve(process.env.EKAB_HERE)+path.sep):new URL('./',import.meta.url);
const SRC=path.resolve(process.env.EKAB_SRC||'.');
const EX=fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded',HERE));
/* πλήρης διαδρομή: το εργαλείο δεν ψάχνει πρόγραμμα στο PATH */
const PYTHON=process.env.EKAB_PYTHON||'';
if(!path.isAbsolute(PYTHON))throw Error('EKAB_PYTHON: δώσε την πλήρη διαδρομή του python');
const WORK=fs.mkdtempSync(path.join(os.tmpdir(),'ekab-photo-'));

const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function load(p){const b=fs.readFileSync(p),n=b.readUInt32LE(12);return{j:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(20+n+8)}}
function acc({j,bin},i){const a=j.accessors[i],v=j.bufferViews[a.bufferView],T=CT[a.componentType],k=N[a.type],size=T.BYTES_PER_ELEMENT*k,stride=v.byteStride||size,off=(v.byteOffset||0)+(a.byteOffset||0);
 const out=new T(a.count*k);const u=new Uint8Array(out.buffer);for(let r=0;r<a.count;r++)u.set(bin.subarray(off+r*stride,off+r*stride+size),r*size);
 if(a.normalized){const max=T===Uint16Array?65535:T===Uint8Array?255:T===Int16Array?32767:127;return Float32Array.from(out,x=>x/max)}return out}
const mul=(a,b)=>{const r=new Array(16).fill(0);for(let c=0;c<4;c++)for(let w=0;w<4;w++)for(let k=0;k<4;k++)r[c*4+w]+=a[k*4+w]*b[c*4+k];return r};
function local(n){if(n.matrix)return n.matrix;const[x,y,z,w]=n.rotation||[0,0,0,1],s=n.scale||[1,1,1],t=n.translation||[0,0,0];
 return[(1-2*(y*y+z*z))*s[0],2*(x*y+z*w)*s[0],2*(x*z-y*w)*s[0],0,2*(x*y-z*w)*s[1],(1-2*(x*x+z*z))*s[1],2*(y*z+x*w)*s[1],0,2*(x*z+y*w)*s[2],2*(y*z-x*w)*s[2],(1-2*(x*x+y*y))*s[2],0,t[0],t[1],t[2],1]}
function prims(path){const g=load(path),j=g.j,out=[];
 (function walk(list,M){for(const i of list){const n=j.nodes[i],W=mul(M,local(n));
  if(n.mesh!==undefined)for(const p of j.meshes[n.mesh].primitives){const P=acc(g,p.attributes.POSITION),Nn=acc(g,p.attributes.NORMAL),uv=Float32Array.from(acc(g,p.attributes.TEXCOORD_0)),count=P.length/3;
   const pos=new Float64Array(P.length),nrm=new Float64Array(P.length);
   for(let v=0;v<count;v++){const[x,y,z]=[P[v*3],P[v*3+1],P[v*3+2]],[a,b,c]=[Nn[v*3],Nn[v*3+1],Nn[v*3+2]];
    for(let k=0;k<3;k++){pos[v*3+k]=W[k]*x+W[4+k]*y+W[8+k]*z+W[12+k];nrm[v*3+k]=W[k]*a+W[4+k]*b+W[8+k]*c}
    const l=Math.hypot(nrm[v*3],nrm[v*3+1],nrm[v*3+2])||1;for(let k=0;k<3;k++)nrm[v*3+k]/=l}
   out.push({pos,nrm,uv,tri:p.indices!==undefined?Uint32Array.from(acc(g,p.indices)):Uint32Array.from({length:count},(_,i)=>i),mat:p.material??0})}
  walk(n.children||[],W)}})(j.scenes[j.scene||0].nodes,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 return{...g,prims:out}}
function bounds(prs,tris){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of prs)for(const v of(tris||p.tri))for(let k=0;k<3;k++){const x=p.pos[v*3+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}return{lo,hi}}
function components(p){const{lo,hi}=bounds([p]),span=Math.max(...hi.map((h,k)=>h-lo[k])),ids=new Map(),w=new Uint32Array(p.pos.length/3);
 for(let v=0;v<w.length;v++){const key=[0,1,2].map(k=>Math.round((p.pos[v*3+k]-lo[k])/span*20000)).join();let id=ids.get(key);if(id===undefined)ids.set(key,id=ids.size);w[v]=id}
 const par=Uint32Array.from({length:ids.size},(_,i)=>i),f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
 for(let t=0;t<p.tri.length;t+=3){const r=f(w[p.tri[t]]);par[f(w[p.tri[t+1]])]=r;par[f(w[p.tri[t+2]])]=r}
 const comps=new Map();for(let t=0;t<p.tri.length;t+=3){const l=f(w[p.tri[t]]);if(!comps.has(l))comps.set(l,[]);comps.get(l).push(p.tri[t],p.tri[t+1],p.tri[t+2])}
 return[...comps.values()].sort((a,b)=>b.length-a.length)}

const ours=JSON.parse(fs.readFileSync(EX+'/geo-full.json')).parts;
fs.mkdirSync(EX+'/photo',{recursive:true});
const M={};const get=f=>M[f]??=prims(path.join(SRC,f+'.glb'));
const whole=(f,n)=>{const g=get(f);return n.map(i=>[g.prims[i],g.prims[i].tri])};
/* το μεγαλύτερο συνεχές κομμάτι: αφήνει έξω αγγεία και ουρητήρες του μοντέλου */
const largest=(f,n)=>{const p=get(f).prims[n];return[[p,components(p)[0]]]};
const side=(f,n,sign)=>{const p=get(f).prims[n],x=c=>{const b=bounds([p],c);return(b.lo[0]+b.hi[0])/2};return[[p,components(p).slice(0,2).sort((a,b)=>sign*(x(b)-x(a)))[0]]]};
/* όργανο: [αρχείο, κομμάτια, τρίγωνα που φτάνουν] */
const PARTS={heart:['heart',()=>whole('heart',[0]),22600],brain:['brain',()=>whole('brain',[0]),9600],
 lungR:['lungs',()=>side('lungs',1,-1),7000],lungL:['lungs',()=>side('lungs',1,1),7000],
 kidneyR:['kidneys',()=>largest('kidneys',0),6000],kidneyL:['kidneys',()=>largest('kidneys',1),6000],
 smallgut:['intestines',()=>whole('intestines',[2]),24000],largegut:['intestines',()=>whole('intestines',[0,1]),32000]};
const chunks=[];let at=0;
const push=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),o=at,pad=(4-b.length%4)%4;chunks.push(b,Buffer.alloc(pad));at+=b.length+pad;return o};
const out=[],tex=new Map();
for(const[id,[file,pick,budget]]of Object.entries(PARTS)){
 const g=get(file),list=pick(),target=ours.find(p=>p.id===id);
 const all={lo:[1e9,1e9,1e9],hi:[-1e9,-1e9,-1e9]};
 for(const[p,tri]of list){const b=bounds([p],tri);for(let k=0;k<3;k++){all.lo[k]=Math.min(all.lo[k],b.lo[k]);all.hi[k]=Math.max(all.hi[k],b.hi[k])}}
 /* χωράει στις διαστάσεις του δικού μας οργάνου, με τέντωμα έως 20% ανά άξονα */
 const s=[0,1,2].map(k=>(target.hi[k]-target.lo[k])/(all.hi[k]-all.lo[k])),u=Math.cbrt(s[0]*s[1]*s[2]),sc=s.map(x=>Math.min(u*1.2,Math.max(u*.8,x)));
 const c=[0,1,2].map(k=>(all.lo[k]+all.hi[k])/2),t=[0,1,2].map(k=>(target.lo[k]+target.hi[k])/2);
 const total=list.reduce((a,[,tri])=>a+tri.length/3,0),byMat=Map.groupBy(list,([p])=>p.mat);let kept=0;
 for(const[mat,ls]of byMat){
  const pos=[],nrm=[],uv=[],idx=[],seen=new Map();
  for(const[p,tri]of ls)for(const v of tri){
   const xyz=[0,1,2].map(k=>t[k]+(p.pos[v*3+k]-c[k])*sc[k]),q=[0,1,2].map(k=>p.nrm[v*3+k]/sc[k]),l=Math.hypot(...q)||1,nn=q.map(x=>Math.round(x/l*127)),st=[p.uv[v*2],p.uv[v*2+1]];
   const key=[...xyz.map(x=>Math.round(x*1e5)),...nn.map(x=>Math.round(x/8)),...st.map(x=>Math.round(x*4096))].join();
   let n=seen.get(key);if(n===undefined){n=pos.length/3;seen.set(key,n);pos.push(...xyz);nrm.push(...nn);uv.push(...st)}idx.push(n);
  }
  let index=Uint32Array.from(idx);
  const want=Math.floor(budget*(idx.length/3)/total)*3;
  if(want<index.length)[index]=MeshoptSimplifier.simplify(index,Float32Array.from(pos),3,want,.01,[]);
  /* μόνο οι κορυφές που έμειναν, με θέσεις 16 bit */
  const map=new Map(),P=[],Nn=[],U=[];
  const I32=index.map(v=>{let n=map.get(v);if(n===undefined){n=map.size;map.set(v,n);P.push(...pos.slice(v*3,v*3+3));Nn.push(...nrm.slice(v*3,v*3+3));U.push(uv[v*2],uv[v*2+1])}return n});
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];P.forEach((x,i)=>{const k=i%3;if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x});
  const m=g.j.materials[mat],pm=m.pbrMetallicRoughness||{};
  const img=ref=>{if(!ref)return null;const i=g.j.textures[ref.index].source,key=file+'-'+i;
   if(!tex.has(key)){const v=g.j.bufferViews[g.j.images[i].bufferView],f=path.join(WORK,key+'.src');fs.writeFileSync(f,g.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));tex.set(key,f)}return key+'.jpg'};
  const n=map.size,w=n>65535?1:0;
  out.push({id,v:n,n:I32.length,w,lo,hi,po:push(Uint16Array.from(P,(x,i)=>Math.round((x-lo[i%3])/(hi[i%3]-lo[i%3]||1)*65535))),no:push(Int8Array.from(Nn)),
   uo:push(Float32Array.from(U)),io:push(w?Uint32Array.from(I32):Uint16Array.from(I32)),map:img(pm.baseColorTexture),normal:img(m.normalTexture)});
  kept+=I32.length/3;
 }
 console.log(id,'triangles',total,'->',kept);
}
fs.writeFileSync(EX+'/photo/photo.json',JSON.stringify({parts:out}));
fs.writeFileSync(EX+'/photo/photo.bin.gz',zlib.gzipSync(Buffer.concat(chunks),{level:9}));
execFileSync(PYTHON,['-I','-c',`import sys
from PIL import Image
for src,out in zip(sys.argv[1::2],sys.argv[2::2]):
    im=Image.open(src).convert('RGB');im.thumbnail((1024,1024));im.save(out,quality=82)`,...[...tex].flatMap(([key,f])=>[f,path.join(EX,'photo',key+'.jpg')])],{stdio:'inherit'});
fs.rmSync(WORK,{recursive:true,force:true});
