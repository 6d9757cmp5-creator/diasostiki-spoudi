// Hold a visible passage through a reading preference change or a rotation.
// This is transient geometry only. Reload/Back between documents is handled
// by resume-place and navigation to a new chapter must always win.
const passages = [
  '.reader-paragraph > .ls-passage', '.reader-paragraph:not(:has(> .ls-passage))',
  '.expanded-theory-2026>p', '.study-pair>div', '.study-meaning>div', '.lesson-process li',
  '.ls-acs-core p', '.ls-acs-case p', '.ls-acs-case blockquote', '.lesson-sos',
  '.lesson-more p', '.lesson-more li', '.lesson-more h3', '.ls-concept',
  '.check-question', '.check-answer', '.ls-check > summary', '.ls-check label'
].join(',');

export function readingTop(top, height, viewport) {
  if (top < viewport - 70 && top + height > 80) return top;
  return Math.min(115, Math.round(viewport / 3));
}

function visiblePassage() {
  const lesson = document.querySelector('details.reader-fold[open]');
  if (!lesson || scrollY < 50 || document.querySelector('dialog[open]')) return null;
  let point = null;
  for (const node of lesson.querySelectorAll(passages)) {
    if (node.closest('.ls-exercise-aside,.compact-sources')) continue;
    const rect = node.getBoundingClientRect();
    if (!rect.height || rect.bottom <= 80 || rect.top >= innerHeight - 70) continue;
    // Prefer a paragraph near the reading line over the bottom of a tall image.
    const distance = Math.abs(rect.top - 120);
    if (!point || distance < point.distance) point = {lesson,node,distance,top:rect.top};
  }
  return point;
}

export function watchReadingLine() {
  let width = innerWidth, last = null, panelPoint = null, active = null;
  let frame = 0, timer = 0;
  const sample = () => {
    frame = 0;
    if (!active && !panelPoint && width === innerWidth) last = visiblePassage();
  };
  const afterScroll = () => {
    if (active || frame || width !== innerWidth) return;
    clearTimeout(timer);
    timer = setTimeout(() => { frame = requestAnimationFrame(sample); },75);
  };
  function stop() {
    active?.abort();
    active = null;
  }
  function hold(point) {
    stop();
    if (!point) return;
    const {lesson,node,top} = point;
    const controller = new AbortController();
    active = controller;
    const align = () => {
      if (controller.signal.aborted || !lesson.open || !node.isConnected) return;
      const rect = node.getBoundingClientRect();
      if (!rect.height) return;
      const delta = rect.top - readingTop(top,rect.height,innerHeight);
      if (Math.abs(delta) > 1) window.scrollBy({top:delta,behavior:'instant'});
    };
    requestAnimationFrame(align);
    for (const delay of [80,250,560]) setTimeout(() => {
      if (controller.signal.aborted) return;
      align();
      if (delay === 560) { stop(); sample(); }
    },delay);
  }
  // The shared toolbar may mount after the reader. Observe its actual panel
  // on the first opening, before the toolbar dispatches the history change.
  let panel;
  function onPanelChange() {
    if (!panel.hidden) {
      panelPoint ||= visiblePassage();
      return;
    }
    const point = panelPoint;
    panelPoint = null;
    hold(point);
  }
  const observer = new MutationObserver(onPanelChange);
  document.addEventListener('click', event => {
    if (!event.target.closest?.('.b-aa,.b-side-theme')) return;
    const next = document.querySelector('.b-aa-panel');
    if (!next) return;
    if (panel !== next) {
      observer.disconnect();
      panel = next;
      observer.observe(panel,{attributes:true,attributeFilter:['hidden']});
    }
    if (panel.hidden) panelPoint = visiblePassage();
  },true);
  const interrupt = event => {
    if (event.target?.closest?.('.b-aa,.b-aa-panel') || event.key === 'Escape') return;
    stop();
    if (event.type === 'wheel' || event.type === 'touchmove' || event.type === 'keydown' || event.target?.closest?.('a,button,summary,input,select,textarea')) {
      panelPoint = null;
    }
  };
  for (const type of ['pointerdown','wheel','touchstart','touchmove','keydown']) {
    window.addEventListener(type,interrupt,{capture:true,passive:true});
  }
  for (const type of ['pagehide','hashchange','ekab:study-context']) {
    window.addEventListener(type,() => {
      stop();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame = 0;
      last = panelPoint = null;
    });
  }
  document.addEventListener('change',event=>{
    if (event.target.matches?.('.ls-layout') && event.isTrusted) hold(visiblePassage());
  },true);
  window.addEventListener('scroll',afterScroll,{passive:true});
  window.addEventListener('resize',()=>{
    if (width === innerWidth) return;
    width = innerWidth;
    hold(panelPoint || last);
  });
  sample();
}
