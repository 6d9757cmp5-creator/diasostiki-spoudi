// Run from the repository root against an isolated copy of the public URL layout.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { SAEK_ECG } from '../../site/atla/practice/ecg-links.mjs';

const base = 'http://127.0.0.1:8799/site/';
const mode = process.env.CHECK_MODE;
const width = Number(process.env.CHECK_WIDTH);
const jobs = [];
for (let n = 1; n <= 20; n++) {
  const page = 'saek-course-' + String(n).padStart(2, '0') + '.html';
  const html = readFileSync('site/pages/source/saek/' + page, 'utf8');
  for (const [, id] of html.matchAll(/id="(lesson-\d+)"/g)) {
    const wide = n <= 2 || (n === 6 && id === 'lesson-4') || SAEK_ECG[page + '#' + id];
    jobs.push({page, id, width, expected:wide ? 'wide' : 'inline'});
  }
}
assert.equal(new Set(jobs.map(j => j.page + '#' + j.id)).size, 247);
assert.equal(jobs.length, 247);
if (mode === 'anatomy') {
  jobs.length = 0;
  // Explicit coverage of each curated link, including different exit methods.
  const links = [
    "01-1-0-button",
    "01-2-0-escape",
    "01-3-0-native",
    "01-3-1-button",
    "01-4-0-escape",
    "01-4-1-native",
    "01-5-0-button",
    "01-5-1-escape",
    "01-7-0-native",
    "01-7-1-button",
    "01-8-0-escape",
    "01-8-1-native",
    "01-9-0-button",
    "01-9-1-escape",
    "01-10-0-native",
    "01-10-1-button",
    "01-11-0-escape",
    "01-12-0-native",
    "01-12-1-button",
    "01-13-0-escape",
    "01-13-1-native",
    "01-14-0-button",
    "02-2-0-escape",
    "02-3-0-native",
    "02-3-1-button",
    "02-4-0-escape",
    "02-6-0-native",
    "02-7-0-button",
    "02-8-0-escape",
    "02-9-0-native",
    "02-11-0-button",
    "02-12-0-escape",
    "02-13-0-native",
    "05-8-0-button",
    "05-9-0-escape",
    "05-10-0-native",
    "06-5-0-button",
    "06-5-1-escape",
    "06-6-0-native",
    "06-6-1-button",
    "06-7-0-escape",
    "06-7-1-native",
    "10-1-0-button",
    "10-2-0-escape",
    "10-3-0-native",
    "10-7-0-button",
    "10-8-0-escape",
    "10-9-0-native",
    "10-10-0-button",
    "10-16-0-escape",
    "10-17-0-native",
    "11-6-0-button",
    "14-3-0-escape",
    "14-3-1-native",
    "14-4-0-button",
    "14-7-0-escape",
    "14-7-1-native",
    "14-8-0-button",
    "14-8-1-escape",
    "14-9-0-native",
    "14-9-1-button",
    "14-10-0-escape",
    "14-11-0-native",
    "14-11-1-button",
    "17-2-0-escape",
    "17-8-0-native",
    "17-9-0-button",
    "17-10-0-escape",
    "17-11-0-native",
    "17-12-0-button",
    "18-2-0-escape",
    "18-2-1-native",
    "18-5-0-button",
    "18-6-0-escape",
    "18-8-0-native",
    "18-9-0-button",
    "18-9-1-escape",
    "18-10-0-native",
    "18-10-1-button"
];
  const sizes = width === 390 ? [320,390,720] : [900,1200,1366,1920];
  for (const size of sizes) links.forEach((value,i) => {
    if (size !== width && i % 13 !== 0) return;
    const [course, chapter, index, exit] = value.split('-');
    jobs.push({page:'saek-course-'+course+'.html',id:'lesson-'+chapter,width:size,index:Number(index),exit});
  });
}

// Use a silent, local stream so this covers native playback without fetching a lesson.
async function hiddenVideo(root) {
  const tabs = root.locator('.ls-aside-tabs');
  const layout = root.locator('.ls-layout');
  const video = root.locator('figure.b-lesson-video video');
  const choose = kind => tabs.locator('[data-which="'+kind+'"]').press('Enter');
  await choose('video');
  await video.evaluate(el=>{
    const canvas = document.createElement('canvas');
    const stream = canvas.captureStream();
    el.muted = true;
    el.srcObject = stream;
    canvas.getContext('2d').fillRect(0,0,20,20);
  });
  const play = async () => {
    await video.evaluate(el=>{
      el.play().catch(()=>{});
      el.srcObject.getVideoTracks()[0].requestFrame();
    });
    await video.page().waitForFunction(()=> {
      const v = document.querySelector('.reader-fold[open] .b-lesson-video video');
      return v && !v.paused && v.readyState >= 2;
    },null,{timeout:5000});
  };
  try {
    for (const kind of ['images','exercise']) {
      await choose('video');
      await play();
      assert.equal(await video.evaluate(el=>el.paused),false);
      await choose(kind);
      assert(await video.isHidden());
      assert(await video.evaluate(el=>el.paused));
    }
    await choose('video');
    assert(await video.evaluate(el=>el.paused));
    await play();
    await layout.selectOption('inline');
    assert(await video.isVisible());
    assert.equal(await video.evaluate(el=>el.paused),false);
    await layout.selectOption('text');
    assert(await video.isHidden());
    assert(await video.evaluate(el=>el.paused));
  } finally {
    await video.evaluate(el=>{ for(const track of el.srcObject.getTracks()) track.stop(); el.srcObject=null; });
  }
}

async function delayedImages(p, root) {
  const tabs = root.locator('.ls-aside-tabs');
  await tabs.locator('[data-which="video"]').waitFor();
  await tabs.locator('[data-which="exercise"]').press('Enter');
  const prompt = root.locator('.ls-check > summary').nth(3);
  await prompt.press('Enter');
  const original = await prompt.elementHandle();
  const before = await original.evaluate(el=>{
    el.scrollIntoView({block:'center',behavior:'instant'});
    return el.closest('.ls-exercise-aside').scrollTop;
  });
  assert(before > 0);
  await p.evaluate(()=>window.releaseChapterImages());
  await tabs.locator('[data-which="images"]').waitFor();
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  assert(await original.evaluate((el,top)=>{
    const pane = el.closest('.ls-exercise-aside');
    const view = pane.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return el === document.activeElement && el.parentElement.open &&
      Math.abs(pane.scrollTop-top)<2 && box.width>0 && box.top>=view.top && box.bottom<=view.bottom;
  },before));
  assert.equal(await tabs.locator('[aria-pressed="true"]').getAttribute('data-which'),'exercise');
}

// A resize moves the same exercise between the side column and the text.
// Check the actual focus target, including the phone dialog after rotation.
async function resizeQuestion(p,root,job,lateGallery=false) {
  const phone=job.width===390;
  if (phone) {
    await root.locator('.knowledge-check > summary').press('Enter');
    await root.locator('.ls-exercise-dialog[open]').waitFor();
  } else if (job.expected==='wide') {
    await root.locator('.ls-aside-tabs [data-which="exercise"]').press('Enter');
  }
  const prompt=root.locator('.ls-acs-quiz .ls-check > summary').nth(3);
  await prompt.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await prompt.press('Enter');
  let target=await prompt.elementHandle();
  await p.waitForFunction(el=>el===document.activeElement&&el.parentElement.open,target);
  if (lateGallery) {
    // Match browsers that do not automatically anchor the page on image load.
    await p.addStyleTag({content:'html, body { overflow-anchor:none !important }'});
    const answer=root.locator('.ls-acs-quiz .ls-check').nth(3).locator('input').first();
    await answer.press('Space');
    target=await answer.elementHandle();
    await p.evaluate(()=>window.releaseChapterImages());
    await root.locator('.ls-aside-tabs [data-which="images"]').waitFor({state:'attached'});
    await p.waitForFunction(el=>{
      const r=el.getBoundingClientRect();
      return el===document.activeElement && el.checked && r.top>60 && r.bottom<innerHeight-55;
    },target);
  }
  const sizes=phone?[[844,390]]:[[1024,768],[job.width,844]];
  for (const [width,height] of sizes) {
    await p.setViewportSize({width,height});
    await p.waitForFunction(el=>{
      const r=el.getBoundingClientRect();
      return el===document.activeElement && el.closest('.ls-check').open && (el.tagName!=='INPUT' || el.checked) && el.closest('.knowledge-check').open &&
        el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },target,{timeout:3500});
  }
  if (phone) {
    await root.locator('.ls-exercise-back').press('Enter');
    await root.locator('.ls-exercise-dialog').waitFor({state:'detached'});
    const back=await root.locator('.knowledge-check > summary').elementHandle();
    await p.waitForFunction(el=>{
      const r=el.getBoundingClientRect();
      return el===document.activeElement && el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },back,{timeout:3500});
    await p.setViewportSize({width:job.width,height:844});
  }
}

async function read(p, root, job) {
  const layout = root.locator('.ls-layout');
  await root.locator('figure.ls-concept .ls-zoom').waitFor();
  if (job.width < 1200) {
    assert.equal(await layout.count(), 0);
    assert.equal(await root.locator('.ls-outline').isVisible(), false);
  } else {
    assert.equal(await layout.inputValue(), job.expected);
    assert.equal(await layout.locator('option').count(), 3);
    assert.match(await layout.locator('option:checked').innerText(), /Προτεινόμενη/);
  }
}

async function outline(p, root, job) {
  // Wait for the complete set of keyboard controls from both media loaders.
  for (const kind of ['images','video','exercise']) {
    await root.locator(`.ls-aside-tabs button[data-which="${kind}"]`).waitFor({state:'attached'});
  }
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  const layout = root.locator('.ls-layout');
  await layout.press('Home');
  assert.equal(await layout.inputValue(),'wide');
  const nav = root.locator('.ls-outline');
  await nav.waitFor();
  // In course 07 the theory starts with a question immediately before the text.
  const theory = job.page==='saek-course-07.html' ? '.ls-focus' : '.reader-paragraph';
  const targets = [['Σχήμα','.ls-concept'],['Θεωρία',theory]];
  if (await root.locator('.ls-acs-case').count()) targets.push(['Παράδειγμα','.ls-acs-case']);
  for (const [name, selector] of targets) {
    const button = nav.getByRole('button',{name,exact:true});
    await button.focus();
    await p.keyboard.press('Enter');
    await p.waitForFunction(([scope,q]) => {
      const el = document.getElementById(scope).querySelector(q);
      const top = el.getBoundingClientRect().top;
      return el === document.activeElement && top >= 50 && top <= 750;
    }, [await root.getAttribute('id'),selector]);
    assert.equal(await button.getAttribute('aria-current'),'true');
  }
  const quiz = nav.locator('button').filter({hasText:/αυτοελέγχου|Αυτοέλεγχος/i}).first();
  if (await quiz.count()) {
    await quiz.press('Enter');
    await root.locator('.ls-exercise-aside.ls-aside-on,.knowledge-check[open]').first().waitFor({state:'attached'});
  }
}

async function compare(p, root, job) {
  const answer = root.locator('.check-answer');
  await answer.waitFor();
  await p.waitForTimeout(1200);
  await p.waitForFunction(node => {
    const b = node.getBoundingClientRect();
    const y = Math.max(65, Math.min(innerHeight-85,b.y+b.height/2));
    return !location.search.includes('review=') && node.contains(document.elementFromPoint(b.x+b.width/2,y));
  },await answer.elementHandle());
  const original = await answer.elementHandle();
  if (job.width === 390) {
    await root.locator('.knowledge-check>summary').click();
    const dialog = p.locator('dialog.ls-exercise-dialog[open]');
    await dialog.locator('.check-answer').waitFor();
    await dialog.locator('.ls-exercise-back').click();
    await dialog.waitFor({state:'detached'});
  } else {
    const layout = root.locator('.ls-layout');
    const before = await layout.inputValue();
    await layout.selectOption('wide');
    await root.locator('.ls-aside-tabs button[data-which="exercise"]').click();
    await answer.waitFor();
    await layout.selectOption('inline');
    await answer.waitFor();
    await layout.selectOption('text');
    await root.locator('.check-question').waitFor();
    await layout.selectOption(before);
  }
  assert(await original.evaluate(el => el.isConnected && el.closest('details').open));
}

async function zoom(p, root, job) {
  const figure = root.locator('figure.ls-concept');
  const open = figure.locator('.ls-zoom');
  await open.waitFor();
  await figure.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const box = await open.boundingBox();
  assert(box.width>=44 && box.height>=44 && box.x>=0 && box.x+box.width<=job.width+2);
  const original = await figure.locator('svg').elementHandle();
  if (job.width === 320) await open.click();
  else await open.press('Enter');
  const dialog = p.locator('dialog.ls-diagram-view[open]');
  const svg = dialog.locator('svg');
  await svg.waitFor();
  const bounds = await svg.boundingBox();
  assert(bounds.width>=210 && bounds.x>=0 && bounds.x+bounds.width<=job.width+1);
  assert(await svg.evaluate(el=>{
    const b=el.getBoundingClientRect();
    return [...el.querySelectorAll('text')].every(label=>{
      const a=label.getBoundingClientRect();
      return a.left>=b.left-1 && a.right<=b.right+1 && a.top>=b.top-1 && a.bottom<=b.bottom+1;
    });
  }));
  await dialog.getByRole('button',{name:'Μεγέθυνση',exact:true}).click();
  await p.keyboard.press('=');
  const factor = (await svg.boundingBox()).width / bounds.width;
  assert(Math.abs(factor-2)<0.025);
  const rotation = job.width===320 && job.page==='saek-course-10.html' && job.id==='lesson-7';
  if (rotation) {
    await p.keyboard.press('=');
    await p.keyboard.press('=');
    const pane = dialog.locator('.ls-diagram-pane');
    const centre = () => pane.evaluate(el => [
      (el.scrollLeft + el.clientWidth/2)/el.scrollWidth,
      (el.scrollTop + el.clientHeight/2)/el.scrollHeight
    ]);
    await pane.evaluate(el => el.scrollTo(el.scrollWidth*.53,0));
    const settle = () => p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    await settle();
    const [x,y] = await centre();
    assert(x>.65);
    await p.setViewportSize({width:844,height:390});
    await settle();
    const [rx,ry] = await centre();
    assert(Math.abs(rx-x)<.01 && Math.abs(ry-y)<.01);
    await p.setViewportSize({width:320,height:844});
    await settle();
    assert(Math.abs((await centre())[0]-x)<.01);
  }
  await svg.dispatchEvent('click');
  assert.equal(await dialog.count(),1);
  assert(await p.evaluate(()=>getComputedStyle(document.documentElement).overflowY==='hidden'));
  if (job.page==='saek-course-01.html' && job.id==='lesson-1') {
    await p.waitForTimeout(180);
    await p.goBack({waitUntil:'commit'});
  }
  else if (job.width===320) await dialog.getByRole('button',{name:'Κλείσιμο',exact:true}).click();
  else await p.keyboard.press('Escape');
  await figure.locator('svg').waitFor();
  assert(await original.evaluate(el=>!!el.closest('figure')));
  if (rotation) {
    await p.waitForFunction(()=>!history.state?.ekabLayer);
    await p.waitForFunction(()=>document.activeElement?.matches('#lesson-7 .ls-zoom'));
    // Back without a rotation must preserve the exact reading position.
    await open.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await p.waitForTimeout(200);
    const before = await p.evaluate(()=>scrollY);
    await open.press('Enter');
    await p.waitForFunction(()=>history.state?.ekabLayer);
    await p.goBack({waitUntil:'commit'});
    await figure.locator('svg').waitFor();
    await p.waitForFunction(()=>document.activeElement?.matches('#lesson-7 .ls-zoom'));
    await p.waitForTimeout(180);
    assert(Math.abs(await p.evaluate(()=>scrollY)-before)<=2);
    // Rotate while zoomed, then close without first turning the phone upright.
    await open.press('Enter');
    await p.waitForFunction(()=>history.state?.ekabLayer);
    await p.keyboard.press('+');
    await p.setViewportSize({width:844,height:390});
    // Wait for the reader's last rotation alignment at 560 ms.
    await p.waitForTimeout(650);
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>!history.state?.ekabLayer);
    await figure.locator('svg').waitFor();
    await p.waitForTimeout(180);
    await p.waitForFunction(()=>{
      const button=document.activeElement;
      if (!button?.matches('#lesson-7 .ls-zoom')) return false;
      const r=button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
  }
}

async function anatomy(p, root, job) {
  const box = root.locator('.saek-anatomy-jump');
  await box.locator('summary').click();
  const link = box.locator('a.saek-anatomy-link').nth(job.index);
  await link.click();
  const dialog = p.locator('#saek-anatomy-dialog[open]');
  const frame = p.frameLocator('#saek-anatomy-dialog iframe');
  const img = frame.locator('#anatomy-fallback .atlas-results img').first();
  await img.waitFor();
  await dialog.locator('iframe[data-ready=true]').waitFor();
  await img.scrollIntoViewIfNeeded();
  await img.evaluate(n=>n.decode());
  const query = frame.locator('#anatomy-fallback-q');
  assert(await query.inputValue());
  assert.equal(await frame.locator('.b-top:visible,.b-side:visible,.b-tabbar:visible').count(),0);
  assert(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth<=2));
  if (job.exit==='native') await p.goBack();
  else if (job.exit==='escape') await query.press('Escape');
  else await dialog.locator('.saek-anatomy-dialog-bar button').click();
  await dialog.waitFor({state:'hidden'});
  await p.waitForFunction(el=>document.activeElement===el,await link.elementHandle());
  assert.equal(await p.locator('#saek-anatomy-dialog iframe').count(),0);
  assert(!await p.evaluate(()=>history.state?.ekabLayer));
}

const test = {read,outline,compare,zoom,anatomy}[mode];
assert.equal(typeof test,'function');
const total = jobs.length;
let passed = 0, failed = 0;
const browser = await chromium.launch({timeout:30000});
const deadline = setTimeout(()=>void browser.close(), 18*60*1000);
async function worker() {
  while (jobs.length && browser.isConnected()) {
    const job=jobs.shift();
    const context=await browser.newContext({
      viewport:{width:job.width,height:844},hasTouch:true,isMobile:job.width<768,
      colorScheme:job.width===1200?'dark':'light',serviceWorkers:'block',reducedMotion:'reduce'
    });
    try {
      await context.route('**/*',r=>r.request().url().startsWith(base) && r.request().method()==='GET' ? r.continue() : r.abort());
      if (mode==='anatomy') await context.addInitScript(()=>{
        localStorage.setItem('ekab.motion.v1','lite');
        localStorage.setItem('ekab.motion.told.v1','1');
      });
      const delayed = mode==='read' && job.width===1366 && job.page==='saek-course-10.html' && job.id==='lesson-7';
      const lateGallery = mode==='read' && job.width===1366 && job.page==='saek-course-07.html' && job.id==='lesson-1';
      if (delayed || lateGallery) await context.addInitScript(()=>{
        const original = window.fetch;
        const wait = new Promise(resolve=>{ window.releaseChapterImages=resolve; });
        window.fetch=async (input,params)=>{
          if (new URL(input?.url||input,location.href).pathname.endsWith('/image-review-2026.json')) await wait;
          return original.call(window,input,params);
        };
      });
      const p=await context.newPage();
      let error=false;
      p.on('pageerror',()=>{error=true;});
      p.setDefaultTimeout(7500);
      await p.goto(base+job.page+(mode==='compare'?'?review=answer':'')+'#'+job.id,{timeout:30000});
      const no=p.locator('#consentBar [data-no]');
      if (await no.isVisible()) await no.click();
      const root=p.locator('#'+job.id+'[open]');
      await root.waitFor({state:'attached'});
      await test(p,root,job);
      if (delayed) {
        await delayedImages(p,root);
        await hiddenVideo(root);
      }
      if (mode==='read' && job.id==='lesson-1') await resizeQuestion(p,root,job,lateGallery);
      assert.equal(p.url(),base+job.page+'#'+job.id);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      assert(!error);
      passed++;
    } catch (e) {
      failed++;
      // Keep browser, request and document details out of the public log.
      if (failed<=10) console.error(mode,job.page,job.id,job.width,e.name,e.stack?.match(/saek-chapters\.mjs:(\d+)/)?.[1]);
    } finally {
      await context.close();
    }
  }
}
try {
  const session=await browser.newBrowserCDPSession();
  const pid=(await session.send('SystemInfo.getProcessInfo')).processInfo.find(x=>x.type==='browser')?.id;
  const profile=(await session.send('Browser.getBrowserCommandLine')).arguments.find(a=>a.startsWith('--user-data-dir='));
  assert(pid>0 && profile);
  await Promise.all(Array.from({length:3},worker));
} finally {
  clearTimeout(deadline);
  await browser.close();
}
console.log(mode,width,passed,'/',total,'passed');
assert.equal(passed,total);
