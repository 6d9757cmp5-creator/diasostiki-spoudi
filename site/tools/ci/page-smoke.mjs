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
async function checkChapterReferences(tab){
 await tab.waitForFunction(()=>document.querySelector('.course-sources .ls-review'),null,{timeout:15000});
 const problem=await tab.evaluate(()=>{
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
async function worker(){
 while(next<jobs.length){
  const index=next++;const {page,viewport}=jobs[index];
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  const tab=await context.newPage();const errors=[];
  tab.on('pageerror',e=>errors.push(e.message.split('\n')[0]));
  try{
    if(returnPages.has(page)) await checkCancelledReturn(tab,base+'/'+page);
    else {
      await tab.goto(base+'/'+page,{waitUntil:'load',timeout:45000});
      await tab.waitForTimeout(1500);
      if(/^saek-course-\d{2}\.html$/.test(page))await checkChapterReferences(tab);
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
