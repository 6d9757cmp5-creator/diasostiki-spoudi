/* Rebuilds the geometry embedded in ui-tools/anatomy-3d/exploded/index.html.
   One-off authoring tool, not run by CI. From an empty folder:
     npm i @gltf-transform/core @gltf-transform/extensions draco3dgltf meshoptimizer
   then run this file with NODE_PATH-resolvable dependencies (copy it next to node_modules and set EKAB_HERE to this folder).
   Sources: BodyParts3D via slorksmo/Human-Atlas (CC BY 4.0, pinned commit) and HuBMAP HRA v1.2 (CC BY 4.0).
   Μετά τα build-geometry, build-lobes και build-photo τρέχει μία φορά το fit-thorax.mjs. */
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const HERE=process.env.EKAB_HERE?pathToFileURL(path.resolve(process.env.EKAB_HERE)+path.sep):new URL('./',import.meta.url);
import fs from 'node:fs';
import zlib from 'node:zlib';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import {MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer';
await MeshoptSimplifier.ready;
/* EKAB_FULL=1: χωρίς απλοποίηση, σε ξεχωριστά αρχεία που ζητά μόνο ο υπολογιστής */
const FULL=process.env.EKAB_FULL==='1';
const HRA=fileURLToPath(new URL('../resources/hra-v1.2',HERE));
const PAGE=fileURLToPath(new URL('../../../ui-tools/anatomy-3d/exploded/index.html',HERE));
const WORK=path.join(os.tmpdir(),'ekab-exploded');fs.mkdirSync(WORK,{recursive:true});
const CDN='https://cdn.jsdelivr.net/gh/slorksmo/Human-Atlas@5bb5713aab18d7fe9380c3339eb09f173491ea06/public/models/';
const atlas=await (await fetch(CDN+'atlas.json')).json();
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco3d.createDecoderModule(),'meshopt.decoder':MeshoptDecoder});
const chunks={};
async function chunk(i){if(!chunks[i]){const name=`body-${i}.bin`,f=path.join(WORK,name);if(!fs.existsSync(f)){const r=await fetch(CDN+name+'.gz');if(!r.ok)throw Error(f);let b=Buffer.from(await r.arrayBuffer());if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);if(b.length!==atlas.chunks[i].bytes)throw Error('size '+f);fs.writeFileSync(f,b)}const b=fs.readFileSync(f);chunks[i]=b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}return chunks[i]}
async function bp(filter){const out=[];for(const p of atlas.parts.filter(filter)){const b=await chunk(p.chunk);out.push({name:p.name,pos:Float32Array.from(new Float32Array(b,p.positions,p.vertexCount*3)),idx:Uint32Array.from(new Uint32Array(b,p.indices,p.indexCount))})}return out}
async function hra(file){const d=await io.read(`${HRA}/${file}.glb`);const out=[];for(const n of d.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const M=n.getWorldMatrix();for(const pr of m.listPrimitives()){const a=pr.getAttribute('POSITION'),pos=new Float32Array(a.getCount()*3),v=[];for(let i=0;i<a.getCount();i++){a.getElement(i,v);for(let k=0;k<3;k++)pos[i*3+k]=M[k]*v[0]+M[4+k]*v[1]+M[8+k]*v[2]+M[12+k]}const ind=pr.getIndices();const idx=ind?Uint32Array.from(ind.getArray()):Uint32Array.from({length:a.getCount()},(_,i)=>i);out.push({name:n.getName()||m.getName(),pos,idx})}}return out}
function bounds(ms){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const m of ms)for(let i=0;i<m.pos.length;i++){const k=i%3;lo[k]=Math.min(lo[k],m.pos[i]);hi[k]=Math.max(hi[k],m.pos[i])}return[lo,hi]}
const centre=ms=>{const[a,b]=bounds(ms);return a.map((v,i)=>(v+b[i])/2)};
const named=rx=>p=>rx.test(p.name);

/* 1. Align the HuBMAP frame to the atlas frame: one uniform scale + translation (least squares on shared organs). */
const pairs=[];
for(const [f,rx] of [['urinary/VH_M_Kidney_L',/^Left kidney$/],['urinary/VH_M_Kidney_R',/^Right kidney$/],['abdomen/VH_M_Spleen',/^Spleen$/],['abdomen/VH_M_Pancreas',/^(Pancreas|Parenchyma of pancreas)$/],['pelvis/VH_M_Urinary_Bladder',/^Urinary bladder$/],['pelvis/VH_M_Pelvis',/hip bone/]])
 pairs.push([f,centre(await hra(f)),centre(await bp(named(rx)))]);
const mean=i=>[0,1,2].map(k=>pairs.reduce((s,p)=>s+p[i][k],0)/pairs.length);
const ma=mean(1),mb=mean(2);let num=0,den=0;for(const p of pairs)for(let k=0;k<3;k++){num+=(p[1][k]-ma[k])*(p[2][k]-mb[k]);den+=(p[1][k]-ma[k])**2}
const S=num/den,T=mb.map((v,k)=>v-S*ma[k]);
console.log('scale',S.toFixed(3),'shift',T.map(v=>v.toFixed(3)).join(','));
for(const p of pairs)console.log(' residual cm',p[0],Math.hypot(...[0,1,2].map(k=>(p[1][k]*S+T[k]-p[2][k])*100)).toFixed(1));
const fit=ms=>ms.map(m=>({...m,pos:m.pos.map((v,i)=>v*S+T[i%3])}));
const H=async (...f)=>fit((await Promise.all(f.map(hra))).flat());

/* 2. Parts, in the order they come off (outer and anterior first). */
/* Limb bones are picked by where they sit (the same rule the page uses); side -1 is the body's right. */
const notBone=/subscapularis|tibialis|fibularis|levator|iliotibial|gingiva|clavicle|scapula$|hip bone/i;
const limb=(which,side)=>bp(p=>{if(p.system!=='skeletal'||notBone.test(p.name))return false;
 const x=(p.bounds[0][0]+p.bounds[1][0])/2,y=(p.bounds[0][1]+p.bounds[1][1])/2;
 const arm=Math.abs(x)>.17&&y>.62,leg=!arm&&y<.9&&Math.abs(x)<.19;
 return (which==='arm'?arm:leg)&&Math.sign(x)===side});
const B=rx=>bp(named(rx));
const sys=(s,rx)=>bp(p=>p.system===s&&rx.test(p.name));
const brainRx=/(gyrus|lobe\b|lobule|cerebell|medulla oblongata|^pons$|midbrain|corpus callosum|thalamus|insula|cuneus|hemisphere|hippocampus|putamen|caudate nucleus|precuneus)/i;
const defs=[
 ['skin',()=>sys('integumentary',/^Skin$/),22000],
 ['sternum',()=>sys('skeletal',/sternum|manubrium|xiphoid|costal cartilage/i),6000],
 ['ribsR',()=>sys('skeletal',/^Right .*\brib$/i),7000],
 ['ribsL',()=>sys('skeletal',/^Left .*\brib$/i),7000],
 ['girdleR',()=>sys('skeletal',/^Right (clavicle|scapula)$/i),2500],
 ['girdleL',()=>sys('skeletal',/^Left (clavicle|scapula)$/i),2500],
 ['skull',()=>sys('skeletal',/^((Left|Right) )?(frontal bone|parietal bone|occipital bone|temporal bone|sphenoid( bone)?|ethmoid|maxilla|nasal bone|zygomatic bone|lacrimal bone|palatine bone)$|^mandible$|^vomer$/i),14000],
 ['brain',()=>bp(p=>p.system==='nervous'&&brainRx.test(p.name)&&!/nerve|central canal|white matter/i.test(p.name)),20000],
 ['cord',()=>H('neurology/VH_M_Spinal_Cord'),3500],
 ['lungR',async()=>[],14000],
 ['lungL',async()=>[],12000],
 ['heart',()=>H('thorax/VH_M_Heart'),18000],
 ['vessels',()=>bp(p=>/^(Ascending aorta|Arch of aorta|Descending thoracic aorta|Descending aorta|Abdominal aorta|Superior vena cava|Inferior vena cava|Pulmonary trunk|Left pulmonary artery|Right pulmonary artery|(Left|Right) common carotid artery|(Left|Right) subclavian artery|Brachiocephalic (artery|trunk)|(Left|Right) common iliac (artery|vein)|(Left|Right) brachiocephalic vein)$/i.test(p.name)),8000],
 ['airway',()=>sys('respiratory',/^(Trachea|(Left|Right) main bronchus|.*segmental bronchial tree)$/i),9000],
 ['esophagus',()=>B(/^(O?E)sophagus$/i),2000],
 ['diaphragm',()=>B(/^Diaphragm$/),6000],
 ['liver',()=>H('abdomen/VH_M_Liver'),11000],
 ['gallbladder',()=>B(/^(Gallbladder|Cystic duct|Common hepatic duct|Common bile duct|Bile duct)$/),2000],
 ['stomach',()=>B(/^Stomach$/),5000],
 ['spleen',()=>H('abdomen/VH_M_Spleen'),3500],
 ['pancreas',()=>H('abdomen/VH_M_Pancreas'),3500],
 ['smallgut',()=>H('abdomen/VH_M_Small_Intestine'),14000],
 ['largegut',()=>H('abdomen/SBU_M_Intestine_Large'),10000],
 ['kidneyR',()=>H('urinary/VH_M_Kidney_R'),5000],
 ['kidneyL',()=>H('urinary/VH_M_Kidney_L'),5000],
 ['ureterR',()=>H('pelvis/VH_M_Ureter_R'),1500],
 ['ureterL',()=>H('pelvis/VH_M_Ureter_L'),1500],
 ['bladder',()=>H('pelvis/VH_M_Urinary_Bladder'),2500],
 ['spine',()=>sys('skeletal',/vertebra|^Atlas$|^Axis$|sacrum|coccyx|intervertebral disk/i),18000],
 ['pelvis',()=>sys('skeletal',/hip bone/i),6000],
 ['armR',()=>limb('arm',-1),9000],
 ['armL',()=>limb('arm',1),9000],
 ['legR',()=>limb('leg',-1),8000],
 ['legL',()=>limb('leg',1),8000],
];
const lungs=await H('thorax/VH_M_Lung');
const lungSide=(ms,right)=>ms.filter(m=>(right?/_R$|_right_/:/_L$|_left_/).test(m.name)&&!/arytenoid|corniculate|cuneiform|bronch[iu]s?_cartilage/.test(m.name));

/* 3. Weld, simplify, quantise. */
function weld(ms){const map=new Map(),P=[],I=[];for(const m of ms){const r=new Uint32Array(m.pos.length/3);for(let i=0;i<r.length;i++){const k=`${Math.round(m.pos[i*3]*5000)},${Math.round(m.pos[i*3+1]*5000)},${Math.round(m.pos[i*3+2]*5000)}`;let v=map.get(k);if(v===undefined){v=P.length/3;map.set(k,v);P.push(m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2])}r[i]=v}for(let i=0;i<m.idx.length;i+=3){const a=r[m.idx[i]],b=r[m.idx[i+1]],c=r[m.idx[i+2]];if(a!==b&&b!==c&&a!==c)I.push(a,b,c)}}return{pos:Float32Array.from(P),idx:Uint32Array.from(I)}}
const out=[],bins=[];let off=0,total=0;
for(const [id,load,budget] of defs){
 let ms=id==='lungR'?lungSide(lungs,true):id==='lungL'?lungSide(lungs,false):await load();
 if(!ms.length){console.log('EMPTY',id);continue}
 let{pos,idx}=weld(ms);const before=idx.length/3;
 if(!FULL&&before>budget){[idx]=MeshoptSimplifier.simplify(idx,pos,3,budget*3,0.012,[]);if(idx.length/3>budget*1.6)[idx]=MeshoptSimplifier.simplifySloppy(idx,pos,3,null,budget*3,0.008)}
 const remap=new Map(),P2=[],I2=new Uint32Array(idx.length);for(let i=0;i<idx.length;i++){let v=remap.get(idx[i]);if(v===undefined){v=remap.size;remap.set(idx[i],v);P2.push(pos[idx[i]*3],pos[idx[i]*3+1],pos[idx[i]*3+2])}I2[i]=v}
 const [lo,hi]=bounds([{pos:Float32Array.from(P2)}]);
 const q=new Uint16Array(P2.length);for(let i=0;i<P2.length;i++){const k=i%3;q[i]=Math.round((P2[i]-lo[k])/(hi[k]-lo[k]||1)*65535)}
 const wide=remap.size>65535,ia=wide?I2:Uint16Array.from(I2);
 const pad=n=>Buffer.alloc((4-n%4)%4);
 const a=Buffer.from(q.buffer),b=Buffer.from(ia.buffer,ia.byteOffset,ia.byteLength);
 out.push({id,v:remap.size,n:I2.length,w:wide?1:0,po:off,io:off+a.length+pad(a.length).length,lo:lo.map(x=>+x.toFixed(5)),hi:hi.map(x=>+x.toFixed(5))});
 bins.push(a,pad(a.length),b,pad(b.length));off+=a.length+pad(a.length).length+b.length+pad(b.length).length;total+=I2.length/3;
 console.log(id.padEnd(12),'src',ms.length,'tris',before,'->',I2.length/3,'centre',lo.map((v,i)=>((v+hi[i])/2).toFixed(2)).join(','),'size',lo.map((v,i)=>(hi[i]-v).toFixed(2)).join(','));
}
const bin=Buffer.concat(bins);const gz=zlib.gzipSync(bin,{level:9});
if(FULL){
 const dir=path.dirname(PAGE);
 fs.writeFileSync(path.join(dir,'geo-full.bin.gz'),gz);
 fs.writeFileSync(path.join(dir,'geo-full.json'),JSON.stringify({parts:out,bytes:gz.length}));
}else{
const json=JSON.stringify({parts:out,data:gz.toString('base64')});
const page=fs.readFileSync(PAGE,'utf8');
fs.writeFileSync(PAGE,page.replace(/(<script type="application\/json" id="geo">)[\s\S]*?(<\/script>)/,(m,a,b)=>a+json+b));
}
console.log('tris',total,'bin',bin.length,'gz',gz.length);
