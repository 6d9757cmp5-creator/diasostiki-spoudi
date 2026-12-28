#!/usr/bin/env node
/** Real browser check of the communication & handover lab on phone and desktop width: every
 * subsection renders, accepts a correct answer as fully correct and reports a wrong one. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {ATMIST,loadCases} from './core.mjs';
const CASES=loadCases(JSON.parse(readFileSync(new URL('./cases.json',import.meta.url),'utf8')));
const base=(process.argv[2]||'http://127.0.0.1:8799').replace(/\/$/,'');
const browser=await chromium.launch();
const c=CASES[0];
try{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const open=async topic=>{
   await page.goto(`${base}/mentor-handover.html?topic=${topic}&case=${c.id}`,{waitUntil:'load',timeout:45000});await page.locator('#hl-exercise').waitFor();
   assert.equal(await overflow(),'',`${width}px ${topic}: no horizontal overflow`);
  };
  const verdict=async()=>(await page.locator('.hl-verdict').last().textContent()).trim();
  // Returns '' when nothing sticks out, otherwise the widest offending elements (for the CI log).
  const overflow=()=>page.evaluate(()=>{
   if(document.documentElement.scrollWidth<=window.innerWidth+1)return '';
   return [...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>window.innerWidth+1)
    .slice(0,5).map(e=>e.tagName.toLowerCase()+'#'+e.id+'.'+String(e.className).split(' ')[0]+' '+Math.round(e.getBoundingClientRect().right)).join(', ');
  });

  await open('capture');
  assert.equal(await overflow(),'',width+': no horizontal overflow');
  assert.equal(await page.locator('#hl-topic-nav button').count(),6);
  assert.equal(await page.locator('#hl-live-qr').count(),1,'QR incident button is available');
  assert.equal(await page.locator('#hl-live-qr').isVisible(),true,'QR incident button is visible on mobile');
  assert.equal(await page.locator('[data-ekab-mobile-experience]').count(),1,'mobile layer loads on handover lab');
  const radio=page.locator('#radioLaunch');
  assert.equal(await radio.count(),1,'radio launcher is available on the page');
  assert.equal(await radio.isVisible(),true,'radio launcher is visible on mobile');
  assert.equal(await radio.evaluate(e=>e.previousElementSibling?.matches('.b-search-btn') && !!e.closest('.b-top') && getComputedStyle(e).position!=='fixed'),true,'radio follows search in the top bar');
  await radio.click();
  assert.equal(await radio.getAttribute('aria-expanded'),'true','radio launcher opens its panel');
  await radio.click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('ekab:incident-qr',{detail:{caseId:'breath',topicId:'structure'}})));
  assert.equal(await page.locator('#hl-case').inputValue(),'breath','QR incident changes case');
  assert.match(await page.locator('#hl-title').textContent(),/Δομή|ATMIST|SBAR/i,'QR incident changes topic');
  await open('capture');
  for(const f of c.capture){const el=page.locator(`[data-field="${f.id}"]`);if(f.kind==='choice')await el.selectOption(f.answer);else await el.fill(f.answer);}
  await page.locator('.hl-check').click();
  assert.match(await verdict(),new RegExp(`Σωστά ${c.capture.length} από ${c.capture.length}`));
  await page.locator('[data-field="head"]').selectOption('Όχι');await page.locator('.hl-check').click();
  assert.match(await page.locator('.hl-result').textContent(),/άγνωστο/,'wrong "no" explains unknown');

  await open('dispatch');
  await page.locator('#hl-readback').fill('Ασθενοφόρο 12, Αγίου Νικολάου 18, Νέα Σμύρνη, πίσω αυλή, ένας τραυματίας');
  await page.locator('.hl-check').first().click();
  assert.match(await verdict(),/Σωστά 6 από 6/);
  await page.locator('#hl-readback').fill('Αγίου Νικολάου 81');await page.locator('.hl-check').first().click();
  assert.match(await page.locator('.hl-result').first().textContent(),/Αριθμός 18/);
  // Closed loop starts out of order; put it right with the arrow buttons.
  const loop=page.locator('.hl-order');
  while((await loop.locator('li').first().getAttribute('data-id'))!=='send')await loop.locator('li[data-id="send"] .hl-move').first().click();
  if((await loop.locator('li').nth(1).getAttribute('data-id'))!=='readback')await loop.locator('li[data-id="readback"] .hl-move').first().click();
  await page.locator('.hl-check').nth(1).click();
  assert.match(await verdict(),/Σωστά 3 από 3/);

  await open('prealert');
  for(const s of c.statements)if(s.prealert)await page.locator(`.hl-checklist input[value="${s.id}"]`).check();
  await page.locator('.hl-check').click();
  assert.match(await verdict(),new RegExp(`Σωστά ${c.statements.length} από`));

  await open('structure');
  const selects=page.locator('.hl-structure select');
  assert.equal(await selects.count(),c.statements.length);
  for(let i=0;i<c.statements.length;i++)await selects.nth(i).selectOption(c.statements[i].slot);
  await page.locator('.hl-check').click();
  assert.match(await verdict(),new RegExp(`Σωστά ${c.statements.length} από`));
  assert.match(await page.locator('.hl-model pre').textContent(),/67 ετών/);
  assert.equal(ATMIST.length,7);

  await open('record');
  const inputs=page.locator('.hl-reading input');
  assert.equal(await inputs.count(),12,'six inputs per measurement');
  assert.deepEqual(await page.locator('.hl-reading legend').allTextContents(),['1η μέτρηση','2η μέτρηση']);
  const fields=['time','hr','rr','bp','spo2','avpu'];
  for(let r=0;r<c.vitals.length;r++)for(let f=0;f<fields.length;f++)await inputs.nth(r*fields.length+f).fill(String(c.vitals[r][fields[f]]));
  await page.locator(`input[name="hl-trend-${c.id}"][value="${c.trend.answer}"]`).check();
  await page.locator('.hl-check').click();
  assert.match(await verdict(),/Σωστά 13 από 13/);
  assert(await page.locator('.hl-records').evaluate(box=>{
   const rect=box.getBoundingClientRect();
   return rect.right<=innerWidth+1 && box.scrollWidth<=box.clientWidth+1 &&
    [...box.querySelectorAll('input')].every(input=>{
     const r=input.getBoundingClientRect();
     return r.left>=rect.left && r.right<=rect.right+1 && r.height>=44 && input.scrollWidth<=input.clientWidth+1;
    });
  }),'both measurements fit without horizontal scrolling');

  await page.reload();
  await page.locator('.hl-reading input').first().waitFor();
  assert.match(await verdict(),/Σωστά 13 από 13/,'all structured answers including AVPU survive reload');

  await open('transfer');
  await page.locator('input[name="hl-flaw"][value="0"]').check();
  await page.locator('.hl-check').nth(1).click();
  assert.match(await verdict(),/Σωστά 1 από 1/);
  assert.match(await page.locator('#hl-score').textContent(),/Σωστά σημεία: 1 \/ 1/,'score counts this page visit');
  assert.ok((await page.locator('#hl-source-list a').count())>=2,'sources listed');
  const refs=page.locator('main > footer details.compact-sources');
  await refs.locator('summary').evaluate(e=>e.click());
  assert.equal(await refs.locator('#hl-source-list a').first().isVisible(),true);
  await page.locator('#hl-topic-nav button[data-topic="dispatch"]').evaluate(e=>e.click());
  assert.equal(await refs.evaluate(e=>e.open),false,'new handover topic starts closed');
  assert.equal(await refs.locator('#hl-source-list a').getAttribute('href'),'saek-course-07.html#lesson-9');
  await page.goto(base+'/mentor-handover.html?topic=prealert&case=breath#L-hbp-b3');
  const label=page.locator('[data-study-point="L-hbp-b3"]');
  await label.waitFor();
  assert.equal(await page.locator('#hl-case').inputValue(),'breath');
  assert.equal(await page.locator('label .gs-actions,.gs-passage input').count(),0);
  assert.equal(await page.locator('.hl-checklist :checked').count(),0);
  await page.locator('#hl-case').selectOption('fall');
  assert.equal(new URL(page.url()).hash,'');
  assert.equal(await label.count(),0);
  assert.equal(await page.locator('[data-study-point="L-hfp-s3"]').count(),1);
  assert.equal(await page.locator('#hl-exercise .hl-verdict').count(),0);
  assert.deepEqual(errors,[],width+': no page errors');
  await context.close();
  console.log('handover lab ok at',width+'px');
 }
}finally{await browser.close();}
