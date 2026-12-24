#!/usr/bin/env node
/**
 * E1: keyboard check of every published page. Tab through the page and fail when
 *  - focus gets stuck on one element (a keyboard trap),
 *  - fewer than 3 different elements can be reached,
 *  - a focused element shows no focus mark (outline or shadow) at all.
 * Usage (from the built folder): node tools/ci/keyboard-check.mjs http://127.0.0.1:8799
 */
import {readdirSync} from 'node:fs';
import {chromium} from 'playwright';
const base=(process.argv[2]||'http://127.0.0.1:8799').replace(/\/$/,'');
const skip=/^(pr6-images-preview|oauth-callback|radio-widget)\.html$/;
const pages=process.env.ONLY?process.env.ONLY.split(','):[...readdirSync('.').filter(f=>f.endsWith('.html')&&!skip.test(f)),'ui-tools/anatomy-3d/exploded/index.html'];
const limit=Math.max(1,Number(process.env.KEYBOARD_CONCURRENCY)||4);
const browser=await chromium.launch();
const out=new Array(pages.length);
let next=0;
async function check(page){
  const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
  const p=await ctx.newPage();
  const problems=[];
  try{
    await p.goto(`${base}/${page}`,{waitUntil:'load',timeout:30000});
    await p.waitForTimeout(1200);
    await p.click('#consentBar [data-no]',{timeout:500}).catch(()=>{});
    const total=await p.evaluate(()=>document.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]').length);
    const seen=new Set();let same=0,last='';
    for(let i=0;i<30;i++){
      await p.keyboard.press('Tab');await p.waitForTimeout(220);
      const info=await p.evaluate(()=>{
        const e=document.activeElement;if(!e||e===document.body)return null;
        const cs=getComputedStyle(e),r=e.getBoundingClientRect();
        const mark=(cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>0)||(cs.boxShadow&&cs.boxShadow!=='none');
        window.__kb=window.__kb||new WeakMap();if(!window.__kbN)window.__kbN=0;
        if(!window.__kb.has(e))window.__kb.set(e,++window.__kbN);
        const d=window.__kb.get(e)+'|'+(e.id||e.className||e.tagName)+'|'+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,20);
        // Native media players and frames keep their own inner focus stops and draw their own focus mark.
        const own=['AUDIO','VIDEO','IFRAME'].includes(e.tagName)||['date','time','datetime-local','month'].includes(e.type);
        return {d:String(d).slice(0,60),mark:mark||own,visible:r.width>0&&r.height>0};
      });
      if(!info)continue;
      if(info.d===last){if(++same>=4&&total>2&&!/^\d+\|(AUDIO|VIDEO|IFRAME)/.test(info.d)&&!/^\d+\|ecg-advanced-frame/.test(info.d)){problems.push('focus stuck on '+info.d);break}}else{same=0;last=info.d}
      seen.add(info.d);
      if(info.visible&&!info.mark&&!problems.some(x=>x.startsWith('no focus mark')))problems.push('no focus mark on '+info.d);
    }
    if(seen.size<Math.min(3,total))problems.push('only '+seen.size+' focusable elements reached');
  }catch(e){problems.push('error '+String(e.message).slice(0,80))}
  finally{await ctx.close()}
  return {page,problems};
}
try{
  await Promise.all(Array.from({length:limit},async()=>{while(next<pages.length){const i=next++;out[i]=await check(pages[i])}}));
}finally{await browser.close()}
const bad=out.filter(r=>r.problems.length);
for(const r of bad)console.log('✗',r.page,r.problems.join('; '));
console.log(bad.length?`${bad.length} από ${pages.length} σελίδες με πρόβλημα`:`OK · ${pages.length} σελίδες: πλοήγηση με πληκτρολόγιο χωρίς παγίδα και με ορατό δείκτη εστίασης`);
process.exit(bad.length?1:0);
