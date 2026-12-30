import test from 'node:test';
import assert from 'node:assert/strict';
import {insertPractice} from './lesson-practice.mjs';
import fs from 'node:fs';
import {TOPICS} from '../../app/study/protocols-data.mjs';
import {TOPICS as vitals} from '../../tools/vital-signs/core.mjs';
import {TOPICS as handover} from '../../tools/handover-lab/core.mjs';
import {SAEK_LABS} from './lab-links.mjs';
const tracks=JSON.parse(fs.readFileSync(new URL('../../tools/seminars/seminar-tracks.js',import.meta.url),'utf8').split('window.EkabSeminarTracks = ')[1].split('];')[0]+']');
const root=new URL('../../pages/source/',import.meta.url);
const sources=new Map();
for(const dir of fs.readdirSync(root))for(const f of fs.readdirSync(new URL(dir+'/',root)))sources.set(f,fs.readFileSync(new URL(dir+'/'+f,root),'utf8'));
test('every link sits in a lesson that exists and points to a real lab page',()=>{
 assert.ok(Object.keys(SAEK_LABS).length>=10);
 for(const [key,links] of Object.entries(SAEK_LABS)){
  const [page,id]=key.split('#');
  assert.ok(sources.get(page)?.includes(`id="${id}"`),key);
  for(const l of links){
   const url=new URL(l.href,'https://study.invalid/');
   const file=url.pathname.slice(1);
   if(file==='protocols.html')assert.ok(TOPICS.some(t=>t.id===url.searchParams.get('topic')),key);
   assert.ok(sources.has(file),file);
   if(file==='algorithms.html'){
    const track=tracks.find(t=>t.id===url.hash.slice(1));
    const unit=track?.units[Number(url.searchParams.get('step'))-1];
    assert.equal(unit?.[0],key==='saek-course-16.html#lesson-4'?'Ασφάλεια σκηνής':l.title,key);
   }else if(l.href.includes('#'))assert.ok(sources.get(file).includes(`id="${l.href.split('#')[1]}"`),l.href);
  }
 }
});

test('practice points to the reading passage about the lab, even after an unrelated introduction',()=>{
 const box={dataset:{}};
 let position;
 const intro={textContent:'Εισαγωγή',after:()=>{position=0}};
 const relevant={textContent:'Τα ζωτικά σημεία',after:()=>{position=1}};
 insertPractice({querySelectorAll:()=>[intro,relevant]},box,/ζωτικ/iu);
 assert.equal(position,1);
 assert.equal(box.dataset.returnParagraph,'1');
});
test('transport and emergency department links use the matching tools',()=>{
 for(const [lesson,tool] of [['19:2','vitals'],['19:8','vitals'],['19:13','handover'],['20:3','handover'],['20:12','handover']]){
  const [course,id]=lesson.split(':');
  assert.equal(SAEK_LABS['saek-course-'+course+'.html#lesson-'+id][0].href.split(/[?#]/)[0],'mentor-'+tool+'.html');
 }
});

test('new lesson links match actual reading passages and cover five labs, pharmacology, emergency topics and the existing case',()=>{
 const tools=new Set();
 for(const [key,links] of Object.entries(SAEK_LABS)){
  const [page,id]=key.split('#');
  const section=sources.get(page).split('id="'+id+'"')[1].split('id="lesson-')[0];
  const paragraphs=Array.from(section.matchAll(/<p[^>]*reader-paragraph[^>]*>(.*?)<\/p>/gs),m=>m[1].replace(/<[^>]+>/g,' '));
  for(const link of links){
   tools.add(link.href.split(/[?#]/)[0]);
   assert.ok(paragraphs.some(text=>link.topic.test(text)),key+' → '+link.href);
  }
 }
 assert.deepEqual([...tools].sort(),['algorithms.html','cases.html','farmaka.html','mentor-airway.html','mentor-auscultation.html','mentor-equipment.html','mentor-handover.html','mentor-vitals.html','profession-law.html','protocols.html']);
});

test('the park case is available only in the three relevant chapters and keeps the airway lab',()=>{
 const linked=Object.entries(SAEK_LABS).filter(([,links])=>links.some(link=>link.href==='cases.html'));
 assert.deepEqual(linked.map(([id])=>id).sort(),[
  'saek-course-16.html#lesson-7','saek-course-17.html#lesson-2','saek-course-17.html#lesson-9'
 ]);
 const links=SAEK_LABS['saek-course-17.html#lesson-2'];
 assert.deepEqual(links.map(l=>l.href),['mentor-airway.html?topic=assessment','cases.html']);
 assert.equal(sources.get('cases.html').includes('content/cases/cases.json'),true);
});

test('pharmacology deep links select existing stable quiz identifiers',()=>{
 const source=fs.readFileSync(new URL('../../tools/pharmacology/farmaka-ui.js',import.meta.url),'utf8');
 const links=Object.values(SAEK_LABS).flat().filter(l=>l.href.startsWith('farmaka.html'));
 assert.equal(links.length,10);
 for(const link of links){
  const url=new URL(link.href,'https://study.invalid/');
  assert.equal(url.hash,'#quiz');
  assert.ok(source.includes("id:'"+url.searchParams.get('question')+"'"),link.href);
 }
});

test('each emergency link opens a unique topic for the chapter, including obstetric practice',()=>{
 const links=Object.entries(SAEK_LABS).filter(([,items])=>items.some(item=>item.href.startsWith('protocols.html?topic=')));
 const targets=new Set();
 for(const [key,items] of links){
  const paths=items.filter(item=>item.href.startsWith('protocols.html?topic='));
  assert.equal(paths.length,1,key);
  const target=paths[0].href.split('topic=')[1];
  targets.add(target);
  if(target==='obstetric')assert.ok(['saek-course-10.html#lesson-5','saek-course-17.html#lesson-13'].includes(key));
 }
 assert.ok(links.length>=24 && targets.size>=10 && targets.has('obstetric'));
});

test('professional guide links open the specific entry named on each chapter card',()=>{
 const guide=sources.get('profession-law.html');
 for(const [course,id,topic] of [['03',1,'workplaces'],['03',2,'privacy'],['03',6,'privacy'],['08',3,'privacy']]){
  const [link]=SAEK_LABS['saek-course-'+course+'.html#lesson-'+id];
  assert.equal(link.href,'profession-law.html#law-'+topic);
  const marker=' id="law-'+topic+'"><summary><span class="law-title">'+link.title+'</span>';
  assert.equal(guide.split(marker).length,2,link.href);
 }
});

test('chapter practice routes point to real subsections of each lab',()=>{
 const topics={vitals,handover};
 for(const lab of ['airway','equipment','auscultation']){
  topics[lab]=JSON.parse(fs.readFileSync(new URL('../../tools/skills-lab/labs/'+lab+'.json',import.meta.url))).topics;
 }
 const selected=new Map();
 for(const [key,links] of Object.entries(SAEK_LABS))for(const link of links){
  const u=new URL(link.href,'https://study.invalid/');
  if(!u.pathname.startsWith('/mentor-'))continue;
  assert.equal(u.searchParams.getAll('topic').length,1,key+' '+link.href);
  const id=u.searchParams.get('topic');
  assert.ok(topics[u.pathname.slice(8,-5)].some(t=>t.id===id),key+' '+id);
  selected.set(key,id);
 }
 for(const [chapter,id] of [['01/3','lung'],['06/6','anatomy'],['20/6','devices'],['03/9','dispatch'],['11/3','transfer'],['20/3','structure'],
  ['11/5','resp'],['05/3','trend'],['05/11','temp'],['06/1','pulse'],['17/7','spo2'],['17/2','assessment'],
  ['02/8','bp'],['05/9','pulse'],['07/9','dispatch'],['09/1','shift'],['13/11','prealert'],['17/10','bvm'],['19/8','trend'],['20/8','stretchers']]){
  assert.equal(selected.get('saek-course-'+chapter.replace('/','.html#lesson-')),id);
 }
});

test('each archived law topic retains the original document in one closed, final disclosure',()=>{
 const main=sources.get('profession-law.html').split('<main class="law-shell">')[1].split('</main>')[0];
 const [content,refs,...extra]=main.split('<details class="compact-sources">');
 assert.equal(extra.length,0);
 assert.doesNotMatch(content,/class="law-(?:citation|sources)"/);
 assert.match(content,/class="act-disclaimer"/);
 const topics=[...content.matchAll(/class="law-item" data-reference="([^"]+)"[^>]*><summary><span class="law-title">([^<]+)/g)];
 assert.equal(topics.length,12);
 for(const [,key,title] of topics){
  const entry=refs.split('<li id="'+key+'">')[1].split('</li>')[0];
  assert.ok(entry.includes('<strong>'+title+'</strong>'));
  assert.match(entry,/class="law-citation">ΦΕΚ/);
  assert.match(entry,/href="https:/);
 }
 assert.equal(refs.match(/<a href=/g).length,19);
});

test('practice keeps the passage, SOS and their existing actions together', () => {
 for (const order of [[], ['ls-tools'], ['lesson-sos'], ['ls-tools','lesson-sos','ls-tools']]) {
  const box = {dataset:{}};
  const nodes = ['reader-paragraph', ...order, 'other'].map(name => ({
   classList: {contains: value => value === name},
   textContent: 'Θεωρία',
   after(item) { this.inserted = item; }
  }));
  nodes.forEach((node, i) => { node.nextElementSibling = nodes[i+1]; });
  insertPractice({querySelectorAll: () => [nodes[0]]}, box, /Θεωρία/u);
  assert.equal(nodes.at(-2).inserted, box);
  assert.equal(box.dataset.returnParagraph, '0');
 }
});
