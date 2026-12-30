/* Text settings (Εσύ › Εμφάνιση): size and an easier-to-read text for dyslexia, applied before the page paints. */
(function(){try{const t=JSON.parse(localStorage.getItem('ekab.text.v1')||'{}'),r=document.documentElement;if(t.size==='m'||t.size==='l'||t.size==='xl')r.dataset.text=t.size;if(t.dys)r.classList.add('ekab-dys')}catch(e){}})();
/* Resolves a site file relative to this script, so pages in subfolders load the same shared files. */
// document.currentScript is null inside a callback, so the base is captured once here.
const EKAB_BASE=(document.currentScript&&document.currentScript.src)||location.href;
function ekabShellFile(){
 const root=new URL('./',EKAB_BASE).pathname;
 const path=location.pathname;
 const file=path.startsWith(root)?path.slice(root.length):path.split('/').pop()||'';
 return file==='ui-tools/anatomy-3d/'?file+'index.html':file;
}
function ekabAt(p){return new URL(p,EKAB_BASE).href;}
/* Pages in the new shell skip the old V6 shell and side menu entirely (no second shell, no flash). */
(function(){const base=EKAB_BASE,file=ekabShellFile();window.__ekabNewShell=/^(saek-course-\d\d|saek|saek-videos|saek-images|anatomia|fysiologia|diasostis|dimosia_ygeia|ektimisi|agglika|theory|practical_exam|written_exam|exam_focus|study_map|apantiseis|eoppep|seminar-prep|profession-law|mentor-library|pdf-library|piges|eclass|manual|legal|sources|ui-tools\/anatomy-3d\/index|saek-exams|supplementary_practice|mentor-oral|mentor-airway|mentor-vitals|mentor-auscultation|mentor-equipment|mentor-handover|mentor-media-credits|farmaka|protocols|contacts|mentor-ecg|study-plan|repair|search|subscription|exam-sim|algorithms|leaderboard).html$/.test(file)})();
(function(){if(window.__ekabNewShell)return;document.documentElement.dataset.sidebarBeta='true';const script=document.createElement('script');script.src=ekabAt('sidebar-beta.js?v=20261127-5');document.head.appendChild(script)})();
(function(){if(document.querySelector('[data-ekab-theme-system]'))return;const link=document.createElement('link');link.rel='stylesheet';link.href=ekabAt('styles/theme-system.css?v=20261127-7');link.dataset.ekabThemeSystem='';document.head.appendChild(link)})();
(function(){var value=null;try{value=localStorage.getItem('ekab.theme.v1')}catch(e){}if(value!=='dark'&&value!=='light'){try{var item=document.cookie.split(';').map(function(part){return part.trim()}).find(function(part){return part.indexOf('ekab.theme.v1=')===0});value=item?item.slice(14):null}catch(e){value=null}}document.documentElement.dataset.theme=value==='light'?'light':'dark'})();;

/* Apply V6's shared palette after page-specific styles so every section stays visually consistent. */
(function(){
 const base=document.currentScript?.src||location.href;
 const mount=()=>{
  if(document.querySelector('link[data-ekab-v6-subsections]'))return;
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href=new URL('styles/v6-subsections.css?v=27.1.208',base).href;
  link.dataset.ekabV6Subsections='';
  document.head.appendChild(link);
 };
 // As soon as the page is parsed (not after every image has loaded), so the colours do not jump.
 if(document.readyState!=='loading')mount();
 else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();

/* Every page shares the home-brand link; the quick guide only runs on the home page. */
(function(){
 const script=document.createElement('script');
 script.src=ekabAt('app/ui/ui-guide.js');
 script.async=true;
 document.head.appendChild(script);
})();

/* Shared on desktop, phone and tablet: chapter suggestions and starter medical book. */
(function(){
 const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=ekabAt('styles/global-tools.css?v=27.1.129');document.head.appendChild(sheet);
 const script=document.createElement('script');script.src=ekabAt('global-tools.js?v=20261228-16');script.async=true;document.head.appendChild(script);
})();

/* One tiny read-only resume tracker shared by Home, SAEK and EOPPEP. */
(function(){
 const script=document.createElement('script');
 script.src=ekabAt('app/study/study-resume.js?v=27.1.552');
 script.async=true;
 document.head.appendChild(script);
})();

/* Shared Experience V4: modern interface and chapter navigation on existing pages.
   Presentation only; no grade or learning-state mutations. */
(function(){
 const sheet=document.createElement('link');
 sheet.rel='stylesheet';sheet.href=ekabAt('styles/experience-v4.css?v=20261101');
 document.head.appendChild(sheet);
 const module=document.createElement('script');
 module.type='module';module.src=ekabAt('app/ui/experience-v4.mjs?v=20261101');
 document.head.appendChild(module);
})();

/* Optional ATLAS study recall is lazy-loaded; no cards or lessons are bundled on each page. */
(function(){
 const module=document.createElement('script');module.type='module';
 module.src=new URL('services/recall/popup.mjs',document.currentScript?.src||location.href).href;
 document.head.appendChild(module);
})();

/* V6 academic shell for the existing learning pages. */
(function(){
 // Keep the page hidden (on the V6 background) until the shell and palette are in place, so the
 // old layout never flashes; v6-shell-loader.js reveals it, and a 6 s fallback always does (large chapters on a slow phone network need about 4 s).
 // Paths are relative to this script (the site root), so pages in subfolders work too.
 const base=document.currentScript?.src,url=p=>base?new URL(p,base).href:p;
 const rootPath=base?new URL('./',base).pathname:'/';
 const isHome=['','index.html'].includes(location.pathname.startsWith(rootPath)?location.pathname.slice(rootPath.length):'x');
 if(window.__ekabNewShell)return;
 if(!isHome){
  const root=document.documentElement;root.classList.add('v6-booting');
  const style=document.createElement('style');
  style.textContent='html.v6-booting body{visibility:hidden}html.v6-booting{background:#f7f6ef}html.v6-booting[data-theme="dark"]{background:#191e19}';
  document.head.appendChild(style);
  window.__ekabV6Reveal=()=>root.classList.remove('v6-booting');
  setTimeout(window.__ekabV6Reveal,6000);
  // Start fetching the shell files now instead of one after another.
  for(const [href,as] of [['styles/v6-shell.css?v=70.1.178','style'],['styles/v6-subsections.css?v=27.1.208','style'],['v6-shell.js?v=20261208-2','script']]){
   const l=document.createElement('link');l.rel='preload';l.as=as;l.href=url(href);document.head.appendChild(l);
  }
 }
 const s=document.createElement('script');s.src=url('v6-shell-loader.js?v=20261208-2');document.head.appendChild(s);
})();

/* Shared reading/practice navigation, without another scoring or progress store. */
(function(){const file=location.pathname.split('/').pop();if(/^(saek-course-\d{2}|saek|saek-exams|theory|eoppep|practical_exam|supplementary_practice|seminar-prep)\.html$/.test(file)){const script=document.createElement('script');script.src=ekabAt('app/study/learning-context.js?v=20261222-1');document.head.append(script);}})();

/* Anonymous presence heartbeat for the home "Βάρδια τώρα" strip, from every page. */
(function(){if(document.querySelector('script[src*="app/radio/shift-presence.js"]'))return;const s=document.createElement('script');s.src=new URL('app/radio/shift-presence.js?v=20261204-1',document.currentScript?.src||location.href).href;s.defer=true;document.head.appendChild(s)})();

/* Study days for the "Συνέπεια μελέτης" widget: the date only (YYYY-MM-DD), on this device, after an explicit study action or five active minutes. */
(function(){try{const file=location.pathname.split('/').pop()||'';if(!/^(saek-course-\d\d|saek-exams|theory|eoppep|practical_exam|written_exam|exam_focus|supplementary_practice|seminar-prep|global-standard|farmaka|protocols|profession-law|mentor-[a-z-]+)\.html$/.test(file))return;
/* A day counts as studied only after real study: marking a chapter/question/topic as read, answering a test
   question, or 5 minutes of reading with the page in front (opening a page alone does not count). */
const key='ekab.study.days.v1',dayOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const mark=()=>{try{const day=dayOf(new Date());let days=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(days))days=[];if(days[days.length-1]!==day){days=days.filter(x=>x!==day);days.push(day);localStorage.setItem(key,JSON.stringify(days.slice(-120)))}}catch(_){}};
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('button,label,a');if(!t)return;
 if(t.matches('.read-button,#catalogReaderMarkRead,#seminarMarkStudied,#reveal,#ai-grade,.atlas-practice-btn,#next')||t.closest('[class*="option"],[class*="choice"],.seminar-mcq-option'))mark()},true);
let active=0,last=Date.now(),interaction=last;
const events=new AbortController();
const options={passive:true,signal:events.signal};
function resetClock(){last=Date.now()}
function interact(){
 const now=Date.now();
 if(now-interaction>120000)last=now;
 interaction=now;
}
for(const event of ['pointerdown','keydown','touchstart','scroll'])document.addEventListener(event,interact,options);
document.addEventListener('visibilitychange',resetClock,options);
window.addEventListener('blur',resetClock,options);
window.addEventListener('focus',resetClock,options);
const timedExam=file==='global-standard.html'||file==='saek-exams.html'||file==='theory.html';
const iv=setInterval(()=>{
 const now=Date.now(),elapsed=now-last;last=now;
 if(elapsed<=0||elapsed>16000||now-interaction>120000)return;
 if(document.visibilityState!=='visible'||!document.hasFocus())return;
 if(timedExam&&!window.EkabActivityTimer?.scope())return;
 active+=elapsed;
 if(active>=300000){mark();clearInterval(iv);events.abort()}
},15000);
}catch(_){}})();

/* Pages already moved to the new shell: top bar, side menu, tab bar and look from shell.js, everything else unchanged. */
(function(){if(window.__ekabLegacyShell)return;window.__ekabLegacyShell=1;const base=EKAB_BASE,file=ekabShellFile();const ready=[],own=[[/^(legal|manual|sources|subscription|leaderboard|mentor-media-credits).html$/,'page-info'],[/^(saek|saek-course-\d\d).html$/,'page-saek-courses'],[/^(saek-exams|saek-images|saek-videos|eclass|study_map).html$/,'page-saek-exams'],[/^(eoppep|theory|practical_exam|exam-sim|seminar-prep).html$/,'page-eoppep'],[/^(farmaka|algorithms|protocols|contacts|profession-law|pdf-library|search|study-plan).html$/,'page-tools'],[/^(mentor-ecg|mentor-vitals|mentor-airway|mentor-auscultation|mentor-equipment|mentor-handover|mentor-library|ui-tools\/anatomy-3d\/index).html$/,'page-labs']].find(x=>x[0].test(file));if(!own)return;document.documentElement.dataset.pageFamily=own[1];for(const f of ['styles/shell.css?v=80','styles/page-shared.css?v=4']){const l=document.createElement('link');l.rel='stylesheet';l.href=new URL(f,base).href;ready.push(new Promise(r=>{l.onload=l.onerror=r}));document.head.append(l)}const wait=document.createElement('style');wait.textContent='html[data-page-family] body{visibility:hidden}';document.head.append(wait);const shown=()=>wait.remove();setTimeout(shown,3000);const go=()=>{ready.push(import(new URL(file==='saek-images.html'?'shell.js?v=gallery-1':'shell.js?v=20261228-16',base).href).then(m=>m.legacy()).catch(()=>document.documentElement.removeAttribute('data-page-family')));Promise.all(ready).finally(()=>requestAnimationFrame(shown))};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go,{once:true});else go()})();

/* Telegram Mini App: only when the page really is inside Telegram. In a plain browser the import
   never happens, so nothing extra is loaded for ordinary visitors. */
(function(){var base=document.currentScript&&document.currentScript.src||location.href;var tg=window.Telegram&&window.Telegram.WebApp;var inside=(tg&&tg.initData)||/(^|[&?])tgWebApp(Data|Platform|Version|ThemeParams)=/.test(location.hash.slice(1));if(!inside)return;import(new URL('app/ui/telegram-miniapp.mjs?v=2',new URL('./',base)).href).then(function(m){return m.loadTelegramSdk().then(function(){return m.setUpMiniApp()})}).catch(function(){})})();
