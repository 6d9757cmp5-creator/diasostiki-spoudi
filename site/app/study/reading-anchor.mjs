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

// A question may be inside a scrolling side column or a phone dialog.
// Remember its control before a breakpoint moves it and drops keyboard focus.
function questionPoint(target, focused = false) {
  const question = target?.closest?.('.ls-check');
  if (!question) return null;
  const lesson = question.closest('.reader-fold[open]');
  if (!lesson || !question.closest('.knowledge-check[open]')) return null;
  const control = target.closest('label')?.querySelector('input') || target.closest('summary,button,input');
  if (!control) return null;
  const node = control.closest('label') || control;
  const rect = node.getBoundingClientRect();
  const panel = node.closest('.ls-exercise-dialog,.ls-exercise-aside')?.getBoundingClientRect();
  if (!rect.height || (!focused && (rect.top >= Math.min(innerHeight - 55, panel?.bottom ?? Infinity) ||
      rect.bottom <= Math.max(60, panel?.top ?? 0)))) return null;
  return {lesson, question, node, control, dialog:node.closest('dialog')};
}

export function watchReadingLine(revealQuestion) {
  let question = null, watching = false;
  // A gallery can arrive in stages, long after the question got focus.
  // Watch just this lesson and stop as soon as the reader moves on.
  const media = typeof ResizeObserver !== 'function' ? null : new ResizeObserver(() => {
    const point = question;
    if (!point || active || panelPoint || width !== innerWidth ||
        !point.question.open || point.control !== document.activeElement) return;
    const rect = point.node.getBoundingClientRect();
    if (rect.height && (rect.top < 60 || rect.bottom > innerHeight - 55)) {
      point.node.scrollIntoView({block:'center',behavior:'instant'});
    }
  });
  const stopMedia = () => {
    media?.disconnect();
    watching = false;
  };
  const rememberControl = event => {
    stopMedia();
    question = questionPoint(event.target, event.target === document.activeElement);
    if (media && question && !question.dialog) {
      watching = true;
      media.observe(question.lesson);
    }
  };
  for (const type of ['focusin','click','change']) document.addEventListener(type,rememberControl,true);
  let width = innerWidth, last = null, panelPoint = null, active = null;
  let frame = 0, timer = 0;
  const sample = () => {
    frame = 0;
    if (!active && !panelPoint && width === innerWidth) {
      last = visiblePassage();
      // A scroll sample can run before ResizeObserver in the same frame.
      // Keep the focused control until a gesture explicitly breaks the link.
      if (question && !(watching && question.control === document.activeElement) &&
          !questionPoint(question.control)) {
        stopMedia();
        question = null;
      }
    }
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
      if (point.question) {
        if (!point.question.open || (point.dialog && !point.dialog.open)) return;
        revealQuestion(lesson,point.question);
        node.scrollIntoView({block:'center',behavior:'instant'});
        if (document.activeElement === document.body) point.control.focus({preventScroll:true});
        return;
      }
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
    stopMedia();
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
      stopMedia();
      question = last = panelPoint = null;
    });
  }
  document.addEventListener('change',event=>{
    if (event.target.matches?.('.ls-layout') && event.isTrusted) hold(visiblePassage());
  },true);
  window.addEventListener('scroll',afterScroll,{passive:true});
  document.addEventListener('scroll',event=>{
    if (question && event.target.contains?.(question.node)) afterScroll();
  },{passive:true,capture:true});
  window.addEventListener('resize',()=>{
    if (width === innerWidth) return;
    width = innerWidth;
    // The diagram owns the viewport. A delayed paragraph alignment would
    // undo the return to its launcher if the reader closes it mid-rotation.
    if (document.querySelector('dialog.ls-diagram-view[open]')) {
      stop();
      return;
    }
    const check = question?.question.open && question.lesson.open && revealQuestion ? question : null;
    hold(panelPoint || check || last);
  });
  sample();
}
