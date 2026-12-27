// Runs in the separate display. It never has access to a learner's controls or answer key.
(() => {
  'use strict';
  window.opener=null;
  const display=document.querySelector('[data-classroom-display]');
  if(!display)return;
  let last=Date.now();
  function conceal(reason){
    display.replaceChildren();
    display.dataset.stopped=reason;
    const title=document.createElement('h1');
    title.textContent='Η προβολή είναι σε παύση';
    display.append(title);
  }
  display.addEventListener('classroom-pulse',()=>{
    const now=Date.now();
    if(!display.dataset.stopped && now-last>8000)conceal('timeout');
    last=now;
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)conceal('pause')});
  window.addEventListener('pagehide',()=>conceal('pause'));
  window.addEventListener('keydown',event=>{if(event.key==='Escape')conceal('pause')});
  const watch=setInterval(()=>{
    if(!display.isConnected){clearInterval(watch);return}
    if(!display.dataset.stopped && Date.now()-last>8000)conceal('timeout');
  },1000);
  display.dataset.ready='true';
})();
