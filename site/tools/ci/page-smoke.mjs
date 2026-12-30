#!/usr/bin/env node
/**
 * Opens every published page in Chromium and fails on uncaught JavaScript errors.
 * Network failures of outside services (sign-in, CDNs) are not counted: the pages
 * must keep working without them. Usage: node tools/ci/page-smoke.mjs http://127.0.0.1:8799
 *
 * Pages open in parallel (PAGE_SMOKE_CONCURRENCY, default 6), each in its own context,
 * so one page never sees another's state. Failures are reported in page order.
 */
import {readdirSync} from 'node:fs';
import {chromium} from 'playwright';
import { checkCancelledReturn, returnPages } from './cancelled-return.mjs';
const base=(process.argv[2]||'http://127.0.0.1:8799').replace(/\/$/,'');
const skip=/^pr6-images-preview\.html$/;
const pages=[...readdirSync('.').filter(f=>f.endsWith('.html')&&!skip.test(f)),'ui-tools/anatomy-3d/index.html','ui-tools/anatomy-3d/exploded/index.html'];
const viewports=[{width:390,height:844},{width:1280,height:800}];
const jobs=pages.flatMap(page=>viewports.map(viewport=>({page,viewport})));
const limit=Math.max(1,Number(process.env.PAGE_SMOKE_CONCURRENCY)||6);
const browser=await chromium.launch();
const results=new Array(jobs.length);
let next=0,done=0;
// R3-03. Check the rendered reader, including the contents of collapsed lessons.
function countImageRegistryLoads(tab){
 let loads=0;
 tab.on('request',request=>{
  if(new URL(request.url()).pathname.endsWith('/content/saek/image-review-2026.json'))loads++;
 });
 return ()=>loads;
}
async function checkChapterReferences(tab,registryLoads){
 await tab.waitForFunction(()=>document.querySelector('#saek-course-images-shortcut,#saek-image-registry-error'),null,{timeout:15000});
 if(registryLoads()!==1)throw Error('expected one image registry request, got '+registryLoads());
 await tab.waitForFunction(()=>document.querySelector('.course-sources .ls-review'),null,{timeout:15000});
 const problem=await tab.evaluate(()=>{
  if(document.querySelector('#saek-image-registry-error')||!document.querySelector('.saek-source-figure'))
   return 'course images unavailable';
  const panels=document.querySelectorAll('.course-sources details.compact-sources');
  const summary=panels[0]?.querySelector(':scope > summary');
  if(panels.length!==1||!summary||panels[0].open)return 'expected one closed source disclosure';
  if(summary.offsetWidth<44||summary.offsetHeight<44||getComputedStyle(summary,'::before').width!=='14px')
   return 'unexpected information symbol or touch target size';
  const safety=document.querySelector('main.reader-main > .course-safety');
  if(!safety?.getClientRects().length)return 'course safety message hidden';
  const lessons=document.querySelectorAll('details.reader-fold[id^="lesson-"]');
  for(const lesson of lessons){
   const escaped=lesson.querySelector('.lesson-more a[href^="https:"],.lesson-process a[href^="https:"]');
   if(escaped)return lesson.id+': supplemental reference outside the chapter disclosure';
   const number=lesson.id.slice(7);
   const chapter=panels[0].querySelector('.ls-review[data-chapter="'+number+'"]');
   if(!chapter)return lesson.id+': missing chapter reference section';
   const guide=chapter.querySelector('[data-course-notes="'+number+'"] .chapter-source-note a[href*="#page="]');
   if(!guide)return lesson.id+': missing curriculum page in chapter references';
   if([...chapter.querySelectorAll('.review-source')].some(p=>/αρμοδιοτήτων|υπηρεσιακ/.test(p.textContent)))
    return lesson.id+': safety notice inside the bibliography';
  }
  return lessons.length?'':'no chapters found';
 });
 if(problem)throw Error(problem);
}
// A review link must never advance a graded attempt or expose exam data.
async function checkStudyLink(tab, page) {
 const plan=page==='study-plan.html';
 const id=plan?'L-plan-t11':'L-qrs-4';
 const state=()=>tab.evaluate(()=>localStorage.getItem('ekab.mentor.ecg-practice.v1'));
 const before=await state();
 await tab.evaluate(key=>{location.hash=key},id);
 const row=tab.locator('[data-study-point="'+id+'"] .gs-passage');
 await row.waitFor({timeout:8000});
 if(plan){
  if(await tab.locator('.plan-method[open] [data-study-point]').count()!==15)
   throw Error('Study methods missing from the expanded panel');
  return;
 }
 if(await tab.locator('#ecg-practice-marks circle').count()!==9 || await tab.locator('#ecg-practice-choices button').count())
  throw Error('Unexpected ECG review strip or active answer');
 await tab.locator('#ecg-practice-next').evaluate(button=>button.click());
 await tab.locator('[data-study-point="L-strip-1"]').waitFor({timeout:8000});
 if(await state()!==before)throw Error('ECG review changed progress');
}
// R4-57. Visiting a published correction must keep the previous quiz in this tab.
async function checkIntroLink(tab, url) {
 const key='ekab.lesson.quiz.v1.saek-course-17.html#lesson-9';
 await tab.goto(url+'?review=intro#lesson-9',{waitUntil:'load',timeout:45000});
 await tab.waitForFunction(()=>{
  const p=document.querySelector('#lesson-9 .reader-paragraph');
  if(!p||p!==document.activeElement)return false;
  const r=p.getBoundingClientRect();
  return r.top>=50 && (r.bottom<=innerHeight-50 || r.height>innerHeight-200);
 },null,{timeout:10000});
 const saved=await tab.evaluate(k=>{
  const v=JSON.stringify({lesson:'lesson-9',at:Date.now(),answers:[{index:1,open:true}]});
  sessionStorage.setItem(k,v);
  return v;
 },key);
 await tab.goto(url+'?review=answer#lesson-9',{waitUntil:'load',timeout:45000});
 await tab.waitForFunction(()=>{
  const answer=document.querySelector('#lesson-9 .check-answer');
  if(!answer||document.activeElement!==answer)return false;
  const r=answer.getBoundingClientRect();
  const panel=answer.closest('.ls-exercise-aside')?.getBoundingClientRect();
  const top=Math.max(60,panel?.top??0), bottom=Math.min(innerHeight-12,panel?.bottom??innerHeight);
  return r.top>=top && (r.bottom<=bottom || r.height>bottom-top-32);
 },null,{timeout:10000});
 await tab.goto(url+'?review=check-5#lesson-9',{waitUntil:'load',timeout:45000});
 await tab.waitForFunction(()=>{
  const q=document.querySelectorAll('#lesson-9 .ls-acs-quiz .ls-check > summary')[4];
  return q && q===document.activeElement && q.getClientRects().length;
 },null,{timeout:10000});
 await tab.goto(url,{waitUntil:'load',timeout:45000});
 if(await tab.evaluate(k=>sessionStorage.getItem(k),key)!==saved)throw Error('Correction replaced a quiz');
}
// R3-02. A shared link to a later lesson must explain the next missing test.
async function checkPrerequisite(tab,url){
 const target='gs-assessment-L3-01';
 const viewport=tab.viewportSize();
 await tab.setViewportSize({width:568,height:320});
 await tab.goto(url+'?view=learn#'+target,{waitUntil:'load',timeout:45000});
 await tab.locator('#learn .gs-lock-note').first().waitFor({timeout:10000});
 const link=tab.locator('#learn .gs-prerequisite a');
 if(await link.count()!==1)throw Error('Missing test link for locked lesson');
 const exam=new URL(await link.evaluate(a=>a.href));
 if(new URL(tab.url()).hash!=='#'+target||exam.searchParams.get('set')!=='1'||
    exam.searchParams.get('returnLesson')!==target||await tab.locator('#learn .gs-reader').count())
  throw Error('Locked lesson did not retain its target and first prerequisite');
 await tab.locator('#gsTitle .b-info').waitFor({timeout:5000});
 // A first visit can show the consent prompt over the centre of a short screen.
 const decline=tab.locator('#consentBar [data-no]');
 if(await decline.isVisible()){
  await decline.click({timeout:5000});
  await decline.waitFor({state:'hidden',timeout:5000});
 }
 const clear=await link.evaluate(async a=>{
  await document.fonts.ready;
  const r=a.getBoundingClientRect(),x=r.left+r.width/2;
  const notice=document.getElementById(a.getAttribute('aria-describedby'));
  const top=document.querySelector('.b-top').getBoundingClientRect().bottom;
  return notice?.getBoundingClientRect().top>=top&&r.height>=44&&
   [r.top+4,r.bottom-4].every(y=>a.contains(document.elementFromPoint(x,y)));
 });
 if(!clear)throw Error('Prerequisite or test button under navigation in landscape');
 await tab.setViewportSize(viewport);
 await link.press('Enter');
 await tab.locator('#exam[data-set="1"] .gs-q').first().waitFor({timeout:10000});
 await tab.locator('#tab-learn').press('Enter');
 await tab.locator('#tab-exam').press('Enter');
 if(new URL(tab.url()).searchParams.get('returnLesson')!==target)
  throw Error('Lost lesson destination on test entry');
}
async function checkReviewOptions(tab,url){
 const options=await tab.evaluate(async()=>{
  const data=await fetch('./global-standard/global-standard.json').then(r=>r.json());
  return data.levels[0].lessons[0].quiz.find(q=>q.id==='L1-01-Q6').options;
 });
 for(const suffix of ['', '-WH']){
  await tab.goto(url+'?review=G-L1-01-Q6'+suffix,{waitUntil:'load',timeout:45000});
  const list=tab.locator('.gs-review-options');
  await list.waitFor({timeout:10000});
  const actual=await list.locator('li').allTextContents();
  if(JSON.stringify(actual)!==JSON.stringify(options))throw Error('Missing or reordered review options');
  if(await list.locator('button,input,.ok,.bad').count())throw Error('Review exposes a graded choice');
  if(await tab.locator('.gs-review .gs-why').count()!==(suffix?1:0))throw Error('Unexpected explanation in review');
 }
}
// A long press on the assessment text must not change a student's score.
async function checkCriterion(tab,url){
 const point='G-E5-OPEN-2-C4';
 const key='ekab.gs.attempt.v1.exam-5';
 const saved=await tab.evaluate(async k=>{
  const data=await fetch('./global-standard/global-standard.json').then(r=>r.json());
  const ids=data.exams.find(e=>String(e.key)==='5').questions.map(q=>q.id);
  const position=ids.indexOf('E5-OPEN-2');
  const value=JSON.stringify({context:localStorage.getItem('ekab.gs.context.v1'),at:Date.now(),ids,
    results:Array(position).fill(false),previous:0,answer:{resolved:true,value:'Δοκιμή εμφάνισης',rubric:[0]}});
  sessionStorage.setItem(k,value);
  return value;
 },key);
 await tab.goto(url+'?review='+point,{waitUntil:'load',timeout:45000});
 const selector='[data-study-point="'+point+'"] .gs-passage';
 await tab.locator('.gs-review '+selector).waitFor({timeout:10000});
 await checkReviewOptions(tab,url);
 if(await tab.evaluate(k=>sessionStorage.getItem(k),key)!==saved)throw Error('Review changed a saved attempt');
 await tab.goto(url+'?view=exam&set=5',{waitUntil:'load',timeout:45000});
 const target=tab.locator(selector);
 await target.waitFor({timeout:10000});
 await target.evaluate(async el=>{
  const label=el.closest('label');
  const box=label.querySelector('input');
  if(box.checked)throw Error('Unexpected initial score');
  const touch={bubbles:true,pointerType:'touch',pointerId:1,isPrimary:true};
  el.dispatchEvent(new PointerEvent('pointerdown',touch));
  await new Promise(done=>setTimeout(done,550));
  el.dispatchEvent(new PointerEvent('pointerup',touch));
  el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
  if(box.checked||!document.querySelector('.ls-touch-actions:popover-open'))throw Error('Long press changed score or did not open actions');
 });
}
// Losing the first library request must not require a page reload or lose a chapter.
async function checkLessonModels(tab, narrow){
 const file=narrow?'nih3d-learning-surface.mjs':'nih3d-library.mjs';
 const route=url=>url.pathname.endsWith('/'+file);
 await tab.route(route,r=>r.fulfill({status:503,body:'Unavailable'}),{times:1});
 const lesson=tab.locator('#lesson-7');
 await lesson.evaluate(el=>el.open=true);
 const panel=lesson.locator('details.saek-anatomy-jump');
 await panel.evaluate(el=>el.open=true);
 const notice=panel.locator('[role=status]');
 await notice.waitFor({state:'visible',timeout:8000});
 if(!await panel.locator('.saek-anatomy-link').first().isVisible())
  throw Error('Basic anatomy link unavailable during library outage');
 await panel.evaluate(el=>new Promise(resolve=>{
  el.addEventListener('toggle',()=>resolve(),{once:true});
  el.open=false;
 }));
 await notice.waitFor({state:'hidden',timeout:5000});
 await panel.evaluate(el=>el.open=true);
 const model=panel.locator('a[data-accession="3DPX-003333"]');
 await model.waitFor({state:'visible',timeout:10000});
 const target=new URL(await model.evaluate(a=>a.href));
 if(target.searchParams.get('from')!==new URL(tab.url()).pathname+'#lesson-7'||
    target.searchParams.get('model')!=='3DPX-003333'||await notice.isVisible())
  throw Error('Wrong model, return link or stale warning after retry');
}
async function worker(){
 while(next<jobs.length){
  const index=next++;const {page,viewport}=jobs[index];
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  const tab=await context.newPage();const errors=[];
  const registryLoads=/^saek-course-\d{2}\.html$/.test(page)?countImageRegistryLoads(tab):null;
  tab.on('pageerror',e=>errors.push(e.message.split('\n')[0]));
  try{
    if(returnPages.has(page)) await checkCancelledReturn(tab,base+'/'+page);
    else {
      await tab.goto(base+'/'+page,{waitUntil:'load',timeout:45000});
      await tab.waitForTimeout(1500);
      if(page==='study-plan.html'||page==='mentor-ecg.html')await checkStudyLink(tab,page);
      if(registryLoads)await checkChapterReferences(tab,registryLoads);
      if(page==='global-standard.html'){
        await checkPrerequisite(tab,base+'/'+page);
        await checkCriterion(tab,base+'/'+page);
      }
      if(page==='saek-course-10.html')await checkLessonModels(tab,viewport.width<720);
      if(page==='saek-course-17.html')await checkIntroLink(tab,base+'/'+page);
    }
  }
  catch(e){errors.push('did not load: '+e.message.split('\n')[0])}
  finally{await context.close()}
  results[index]=errors.length?page+' ('+viewport.width+'px): '+[...new Set(errors)].join(' | '):null;
  done++;process.stdout.write('.'+(done%40?'':'\n'));
 }
}
try{await Promise.all(Array.from({length:Math.min(limit,jobs.length)},worker))}
finally{await browser.close()}
console.log('');
const failures=results.filter(Boolean);
if(failures.length){console.error(failures.length+' page(s) with errors:\n'+failures.join('\n'));process.exit(1)}
console.log('OK · '+pages.length+' pages load without JavaScript errors on phone and desktop width');
