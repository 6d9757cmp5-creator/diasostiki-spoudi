#!/usr/bin/env node
/** Real browser check of the airway, equipment and auscultation labs on phone and desktop width:
 * every subsection renders, every exercise is answered through the page and scores full marks,
 * a wrong answer is reported, sound graphs are computed from the files and audio plays. */
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {readFileSync} from 'node:fs';
const base=(process.argv[2]||'http://127.0.0.1:8799').replace(/\/$/,'');
async function checkStep(sec) {
 const result=await sec.evaluate(panel=>{
  const selected=document.querySelectorAll('.b-labstep[aria-selected="true"]');
  const current=selected[0];
  return selected.length===1 && current.tabIndex===0 &&
   document.querySelectorAll('.sl-ex:not([hidden])').length===1 &&
   current.dataset.exercise===panel.dataset.exercise &&
   current.getAttribute('aria-controls')===panel.id &&
   panel.getAttribute('aria-labelledby')===current.id;
 });
 assert.ok(result,'one selected exercise with its associated tab');
}

async function checkLocationHold(section) {
 const result=await section.evaluate(async panel=>{
  const buttons=panel.querySelectorAll('.sl-locate-item');
  const text=buttons[1].querySelector('.gs-passage');
  const fire=type=>text.dispatchEvent(new PointerEvent(type,{
   bubbles:true,pointerType:'touch',pointerId:22,isPrimary:true,button:0
  }));
  fire('pointerdown');
  await new Promise(resolve=>setTimeout(resolve,510));
  fire('pointerup');
  text.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
  const menu=document.querySelector('.ls-touch-actions:popover-open');
  const unchanged=buttons[0].getAttribute('aria-pressed')==='true';
  menu?.hidePopover();
  return !!menu && unchanged;
 });
 assert.ok(result,'holding a location opens the notes menu without selecting the location');
}

async function checkGraphFocus(page){
 // Replay a late graph status update after the learner has reached Next.
 const stable=await page.evaluate(async()=>{
  const status=document.querySelector('#sl-exercise .sl-ex:not([hidden]) .sl-sound-info');
  const next=document.querySelector('#sl-exercise .b-labnav .b-btn');
  if(!status||!next)return false;
  next.focus({preventScroll:true});
  status.replaceChildren(document.createTextNode(status.textContent));
  await new Promise(resolve=>setTimeout(resolve,100));
  return next.isConnected && document.activeElement===next;
 });
 assert.ok(stable,'updating the sound graph must keep focus on Next');
}
// The shell loads the news badge after the document is ready. Navigating away
// mid-request can cause WebKit to reject the pending fetch on the old page.
// Wait for the real local response and keep all page-error assertions intact.
async function openLab(page,url){
 const [request]=await Promise.all([
  page.waitForEvent('requestfinished',{predicate:r=>r.url()===base+'/content/enimerosi/posts.json',timeout:45000}),
  page.goto(url,{waitUntil:'load',timeout:45000})
 ]);
 const response=await request.response();
 assert.ok(response?.ok(),url+': news feed loaded');
}
const lab=id=>JSON.parse(readFileSync(new URL(`./labs/${id}.json`,import.meta.url),'utf8'));
// Optional second argument "webkit": the Safari engine. WEBKIT_MOBILE=1 adds iPhone touch emulation; it passes
// on Windows WebKit, but headless WebKit on Linux then keeps the first scroll height after the page grows.
const engine=process.argv[3]==='webkit'?webkit:chromium;
const browser=await engine.launch(engine===chromium?{args:['--autoplay-policy=no-user-gesture-required']}:{});

// The phone layout has a floating tab bar at the bottom: bring each control to the middle of the screen first,
// as a finger would, so headless WebKit on Linux never presses the bar instead of the control.
const centre=async loc=>{await loc.evaluate(el=>el.scrollIntoView({block:'center'}));return loc};
async function answer(sec,e){
 switch(e.type){
  case 'label':for(const [n,v] of Object.entries(e.answers))await sec.locator(`select[data-key="${n}"]`).selectOption(v);break;
  case 'identify':for(const [i,it] of e.items.entries())await sec.locator(`select[data-item="${i}"]`).selectOption(it.answer);break;
  case 'classify':for(const [i,it] of e.items.entries())await sec.locator(`select[data-item="${i}"]`).selectOption(it.answer);break;
  case 'truefalse':for(const [i,it] of e.items.entries())await (await centre(sec.locator(`input[name="${e.id}-${i}"][value="${it.answer}"]`))).check();break;
  case 'numbers':for(const f of e.fields)await sec.locator(`input[data-field="${f.id}"]`).fill(String(f.answer));break;
  case 'locate':{
   assert(await sec.locator('.sl-point').evaluateAll(keys=>keys.length>0&&keys.every(k=>{
    const r=k.getBoundingClientRect();
    const m=k.labels[0].getBoundingClientRect();
    return r.width>=44&&r.height>=44&&keys.every(other=>{
     if(k===other)return true;
     const n=other.labels[0].getBoundingClientRect();
     return m.right<=n.left||m.left>=n.right||m.bottom<=n.top||m.top>=n.bottom;
    });
   })),'separate numbered markers and full-sized buttons');
   for(const [i,it] of e.items.entries()){
    await (await centre(sec.locator('.sl-locate-item').nth(i))).click();
    const key=sec.locator(`.sl-point[data-point="${it.answer}"]`);
    const id=await key.getAttribute('id');
    await (await centre(i%2?key:sec.locator(`label[for="${id}"]`))).click();
   }
   break;
  }
  case 'order':
   for(const [i,s] of e.steps.entries()){
    for(;;){const ids=await sec.locator('.sl-order li').evaluateAll(l=>l.map(x=>x.dataset.id));const at=ids.indexOf(s.id);if(at<=i)break;
     await (await centre(sec.locator(`.sl-order li[data-id="${s.id}"] .sl-move`).first())).click();}
   }
 }
}
// Bring a control to the middle of the screen before pressing it, as a finger would; Playwright's own
// scrolling misses some buttons in mobile WebKit on Linux. Reduced motion turns off the smooth scrolling
// of mentor-vitals.css, which WebKit measures mid-scroll.
const press=async loc=>{
 // Two animation frames first: headless WebKit on Linux updates the scroll extent only on a new frame.
 await loc.evaluate(async el=>{for(let i=0;i<2;i++)await new Promise(r=>requestAnimationFrame(r));void document.documentElement.scrollHeight;el.scrollIntoView({block:'center'});});
 try{await loc.click({timeout:10000});}
 catch(err){throw Error('press failed: '+await loc.evaluate(el=>JSON.stringify({rect:el.getBoundingClientRect(),inner:[innerWidth,innerHeight],vv:[visualViewport?.width,visualViewport?.height,visualViewport?.offsetLeft,visualViewport?.offsetTop,visualViewport?.scale],scroll:[scrollX,scrollY],doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.body.getBoundingClientRect().height],ex:[...document.querySelectorAll('.sl-ex')].map(s=>s.dataset.exercise+'@'+Math.round(s.getBoundingClientRect().top+scrollY)+'+'+Math.round(s.offsetHeight)),img:[...document.images].map(i=>i.complete+'/'+i.naturalHeight+'/'+Math.round(i.getBoundingClientRect().height))}))+' '+err.message.split('\n')[0]);}
};
const verdict=sec=>sec.locator('.sl-verdict').textContent();
const overflow=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1?'':[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,4).map(e=>e.tagName+'.'+e.className).join(', '));

try{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce',...(engine===webkit&&width<500&&process.env.WEBKIT_MOBILE?{isMobile:true,hasTouch:true}:{})});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const id of ['airway','equipment','auscultation']){
   const L=lab(id);
   for(const t of L.topics){
    await openLab(page,`${base}/mentor-${id}.html?topic=${t.id}`);
    await page.waitForSelector('body[data-ready]',{state:'attached',timeout:30000});
    // The app shell keeps the page hidden until its styles are in; act only on the visible page.
    await page.waitForFunction(()=>getComputedStyle(document.body).visibility!=='hidden',null,{timeout:15000});
    assert.equal(await page.locator('#sl-title').textContent(),t.title);
    assert.equal(await page.locator('#sl-topic-nav button').count(),L.topics.length);
    for(const e of t.exercises){
     const sec=page.locator(`.sl-ex[data-exercise="${e.id}"]`);
     // the lab guide shows one exercise at a time: open this one through it (as a student would)
     await page.waitForFunction(()=>window.EkabLabGuide,null,{timeout:10000}).catch(()=>{});await page.evaluate(id=>window.EkabLabGuide?.show(id),e.id);assert.equal(await sec.isVisible(),true,`${id}/${e.id} shown by the guide`);
     await checkStep(sec);
     const items=Object.keys(e.items || e.steps || e.fields || e.answers).length;
     assert.equal(await sec.locator('[data-study-point]').count(),1+items,e.id+' prompt and subquestions');
     if(e.id==='heart-sites')await checkLocationHold(sec);
     if(id==='auscultation' && t.id==='lung' && e===t.exercises[0])await checkGraphFocus(page);
     await answer(sec,e);
     const wide=await overflow(page);assert.equal(wide,'',`${width}px ${id}/${e.id}: no horizontal overflow before checking`);
     await press(sec.locator('.sl-check'));
     const reasons=(e.items || []).filter(it=>it.why).length + Object.keys(e.notes || {}).length + Number(!!e.why);
     assert.equal(await sec.locator('.sl-result [data-study-point]').count(),reasons,e.id+' explanations');
     assert.match(await verdict(sec),/^Σωστά (\d+) από \1\./,`${width}px ${id}/${e.id} full marks`);
    }
    assert.equal(await overflow(page),'',`${width}px ${id}/${t.id}: no horizontal overflow`);
    for(const img of await page.locator('.sl-figure img').all()){await page.evaluate(id=>window.EkabLabGuide?.show(id),await img.evaluate(i=>i.closest('.sl-ex')?.dataset.exercise||''));await img.scrollIntoViewIfNeeded();assert.ok(await img.evaluate(i=>i.complete&&i.naturalWidth>0),`${id}/${t.id} image loads`);}
    const refs=page.locator('main > footer details.compact-sources');
    const citations=t.exercises.flatMap(e=>[...new Set(Object.values(e.references||{}))]);
    const shown=refs.locator('.sl-reference');
    assert.equal(await shown.count(),citations.length);
    assert.deepEqual(await shown.allTextContents().then(lines=>lines.map(line=>line.split(' — ')[1])),citations);
    assert.equal(await refs.evaluate(el=>el.open),false);
    await refs.locator('summary').press('Enter');
    if(citations.length)assert.equal(await shown.first().isVisible(),true);
    assert.equal(await overflow(page),'',id+'/'+t.id+': no overflow in references');
    await refs.locator('summary').press('Enter');
    assert.ok((await page.locator('#sl-source-list a').count())>=2,`${id}/${t.id} sources listed`);
   }
   assert.equal(await page.locator('.sl-credit,#sl-credits').count(),0,id+': no credits inside the lab');
   assert.equal(await page.locator('a[href="mentor-media-credits.html"]').count(),1,id+': one licences link');
   const refs=page.locator('main > footer details.compact-sources');
   const licences=refs.locator('a[href="mentor-media-credits.html"]');
   assert.equal(await licences.count(),1,id+': licences share the final disclosure');
   assert.equal(await licences.isVisible(),false,id+': no separate credits label');
   await refs.locator('summary').evaluate(e=>e.click());
   assert.equal(await licences.isVisible(),true,id+': credits still available');
   await page.locator('#sl-topic-nav button').first().evaluate(e=>e.click());
   assert.equal(await refs.evaluate(e=>e.open),false,id+': new topic starts closed');
   if(id==='auscultation'){
    // Switching back starts lazy WAV requests. Leaving mid-fetch can abort
    // them in WebKit. Verify the actual graph on the new topic before leaving.
    const sound=page.locator('.sl-sound:has(audio[data-file$="lung-wheeze-1.wav"])').first();
    await sound.scrollIntoViewIfNeeded({timeout:10000});
    const status=sound.locator('.sl-sound-info[data-clipped]');
    await status.waitFor({state:'attached',timeout:20000});
    assert.ok(Number.isFinite(Number(await status.getAttribute('data-clipped'))),'lung recording decoded on return');
   }
  }

  // Licences live on their own page.
  await openLab(page,`${base}/mentor-media-credits.html`);await page.waitForSelector('body[data-ready]',{state:'attached'});
  assert.ok((await page.locator('#credits li').count())>=30,'licences listed');

  // A wrong answer is reported with the right one.
  await openLab(page,`${base}/mentor-airway.html?topic=oxygen`);await page.waitForSelector('body[data-ready]',{state:'attached'});
  const tf=page.locator('.sl-ex[data-exercise="o2-safety"]');
  await page.waitForFunction(()=>window.EkabLabGuide,null,{timeout:10000}).catch(()=>{});await page.evaluate(id=>window.EkabLabGuide?.show(id),'o2-safety');
  await tf.locator('input[name="o2-safety-2"][value="true"]').check();await press(tf.locator('.sl-check'));
  assert.match(await verdict(tf),/^Σωστά 0 από 6\./);
  assert.match(await tf.locator('.sl-rows').textContent(),/καύση/);

  // Sound: graph computed from the file, saturation measured, audio plays and the marker moves.
  await openLab(page,`${base}/mentor-auscultation.html?topic=technical`);await page.waitForSelector('body[data-ready]',{state:'attached'});
  const first=page.locator('.sl-sound:has(audio[data-file$="noisy-1.wav"])');await page.waitForFunction(()=>window.EkabLabGuide,null,{timeout:10000}).catch(()=>{});await page.evaluate(id=>window.EkabLabGuide?.show(id),await first.evaluate(e=>e.closest('.sl-ex')?.dataset.exercise||''));await first.scrollIntoViewIfNeeded();
  await first.locator('.sl-sound-info[data-clipped]').waitFor({state:'attached',timeout:20000});
  assert.ok(Number(await first.locator('.sl-sound-info').getAttribute('data-clipped'))>0.001,'noisy recording shows saturation');
  const clean=page.locator('.sl-sound:has(audio[data-file$="heart-4.wav"])');await page.waitForFunction(()=>window.EkabLabGuide,null,{timeout:10000}).catch(()=>{});await page.evaluate(id=>window.EkabLabGuide?.show(id),await clean.evaluate(e=>e.closest('.sl-ex')?.dataset.exercise||''));await clean.scrollIntoViewIfNeeded();
  await clean.locator('.sl-sound-info[data-clipped]').waitFor({state:'attached',timeout:20000});
  assert.ok(Number(await clean.locator('.sl-sound-info').getAttribute('data-clipped'))<0.001,'clean recording is not saturated');
  assert.match(await clean.locator('.sl-sound-info').textContent(),/κορεσμός: όχι/);
  const played=await first.locator('audio').evaluate(async a=>{a.muted=true;await a.play();
   // Over the network the file may take a moment to start; wait up to 6 s for real progress.
   const t0=performance.now();while(a.currentTime<=0.3&&performance.now()-t0<6000)await new Promise(r=>setTimeout(r,100));
   a.pause();return a.currentTime;});
  assert.ok(played>0.2,'audio plays');
  assert.ok(await first.locator('canvas').evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let red=0;for(let i=0;i<d.length;i+=4)if(d[i]>200&&d[i+1]<60&&d[i+2]<110)red++;return red>c.height;}),'playback marker drawn');

  const released=await first.evaluate(figure=>{
   const player=figure.querySelector('audio');
   const canvas=figure.querySelector('canvas');
   const context=canvas.getContext('2d');
   let paints=0;
   const paint=context.fillRect.bind(context);
   context.fillRect=(...args)=>{paints++;paint(...args)};
   document.querySelector('#sl-topic-nav button').click();
   window.dispatchEvent(new Event('resize'));
   return !figure.isConnected && !player.hasAttribute('src') && player.paused && paints===0;
  });
  assert.ok(released,'leaving the topic releases the previous player and graph');
  assert.deepEqual(errors,[],width+': no page errors');
  await context.close();
  console.log('skills labs ok at',width+'px',engine.name());
 }

 // Dark theme chosen on the site: every lab page and its panels turn dark (no light box left behind).
 {
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await context.addInitScript(()=>{try{localStorage.setItem('ekab.theme.v1','dark')}catch{}});
  const page=await context.newPage();
  for(const url of ['mentor-airway.html?topic=bvm','mentor-equipment.html?topic=shift','mentor-auscultation.html?topic=heart','mentor-handover.html','mentor-vitals.html','mentor-media-credits.html']){
   await page.goto(`${base}/${url}`,{waitUntil:'load'});await page.waitForTimeout(600);
   const light=await page.evaluate(()=>{
    const lum=c=>{const m=c.match(/[\d.]+/g);if(!m||(m[3]!==undefined&&+m[3]===0))return null;const [r,g,b]=m.map(Number);return (0.2126*r+0.7152*g+0.0722*b)/255;};
    const boxes=[document.body,...document.querySelectorAll('.vs-panel,.vs-aside,.sl-card,.sl-ex select,.vs-sources details,.ekab-nav-back,.sl-sound canvas')];
    return boxes.filter(e=>{const l=lum(getComputedStyle(e).backgroundColor);return l!==null&&l>0.6;}).map(e=>e.tagName+'.'+String(e.className).split(' ')[0]).slice(0,5);
   });
   assert.deepEqual(light,[],url+': light boxes in the dark theme');
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark',url);
  }
  await context.close();console.log('dark theme ok');
 }
}finally{await browser.close();}
