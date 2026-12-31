/**
 * R4-57: a small «Λάθος εδώ;» button after every paragraph of a lesson. It opens the existing report form already
 * pointing at the exact place (chapter, paragraph number, first words). Nothing else about the user is sent.
 */
import { liteOn } from '../ui/lite-mode.mjs';
import { reasonLocation, materialHref } from '../../services/report/reason-points.mjs?v=4';
import { noteScope, watchNoteScope, takeReturn, revealNote } from './note-return.mjs?v=3';
const KEY = 'lsReportDone';
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
// Read the selection before opening the dialog, including selections crossing inline elements.
function selectedPhrase(p) {
  const selection = p.ownerDocument.defaultView?.getSelection();
  if (selection?.rangeCount !== 1 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!p.contains(range.commonAncestorContainer)) {
    return range.intersectsNode(p) ? {outside: true} : null;
  }
  const prefix = range.cloneRange();
  prefix.selectNodeContents(p);
  prefix.setEnd(range.startContainer, range.startOffset);
  const raw = range.toString();
  const quote = raw.trim();
  if (!quote) return null;
  if (quote === p.textContent.trim()) return {whole: true};
  return {quote, start: prefix.toString().length + raw.indexOf(quote)};
}
function paintPhrase(p, phrase) {
  for (const mark of p.querySelectorAll('mark.ls-phrase')) mark.replaceWith(...mark.childNodes);
  p.normalize();
  if (!phrase || p.textContent.slice(phrase.start, phrase.start + phrase.quote.length) !== phrase.quote) return;
  const walker = p.ownerDocument.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  const chunks = [];
  let base = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const start = Math.max(0, phrase.start - base);
    const end = Math.min(node.length, phrase.start + phrase.quote.length - base);
    if (start < end) chunks.push({node, start, end});
    base += node.length;
  }
  for (const {node, start, end} of chunks) {
    const range = p.ownerDocument.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    const mark = p.ownerDocument.createElement('mark');
    mark.className = 'ls-phrase';
    range.surroundContents(mark);
  }
}
// Wait for release so a drag, pinch or cancelled touch never opens the menu.
function onHold(paragraph, actions, signal) {
  if (!HTMLElement.prototype.showPopover) return;
  paragraph.addEventListener('pointerdown', start => {
    // Some exercises attach the control to its label or button after construction.
    // In the skills portfolio the label sits inside the passage. Leave direct checkbox taps alone.
    const disclosure = start.target.closest('.gs-skill-list label') || paragraph.closest('.ls-check > summary, .comprehension-q > summary, .exam-review-item > summary, .sim-sheet label, .sl-reading label, .training-text label, .sl-locate-item');
    const control = start.target.closest('a,button,input,label,select,textarea,summary,[contenteditable]');
    if (!start.isPrimary || start.pointerType === 'mouse' || start.button !== 0 ||
        (control && control !== disclosure)) return;
    const controller = new AbortController();
    const view = paragraph.ownerDocument.defaultView;
    const options = {signal: controller.signal, capture: true};
    // The question reader reuses the same nodes when switching questions.
    signal?.addEventListener('abort', () => controller.abort(), { signal: controller.signal });
    const cancel = () => controller.abort();
    const moved = e => Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 10;
    for (const type of ['pointercancel','pointerdown','scroll','pagehide','visibilitychange']) {
      view.addEventListener(type, cancel, options);
    }
    if (view !== window) window.addEventListener('scroll', cancel, options);
    view.addEventListener('pointermove', e => { if (moved(e)) cancel(); }, options);
    view.addEventListener('pointerup', e => {
      cancel();
      if (paragraph.isConnected && paragraph.getClientRects().length && e.pointerId === start.pointerId && !moved(e) && e.timeStamp - start.timeStamp >= 450) {
        if (disclosure) guardRelease(disclosure);
        showActions(actions, paragraph.closest('dialog[open]') || document.body, selectedPhrase(paragraph), signal, true);
      }
    }, options);
  }, { signal });
}
// A touch release can generate a second click on a menu that appeared under the finger.
// A new press, a keyboard action or an assistive click is a separate choice.
function guardRelease(panel) {
  const opened = performance.now();
  function ignoreRelease(event) {
    if (event.detail === 0 || performance.now() - opened > 500) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  const guard = new AbortController();
  panel.addEventListener('click', ignoreRelease, {capture:true, signal:guard.signal});
  panel.addEventListener('pointerdown', () => guard.abort(), {signal:guard.signal});
  setTimeout(() => guard.abort(), 510);
}
function showActions(actions, host, selected, signal, held = false) {
  const panel = document.createElement('div');
  panel.popover = 'auto';
  panel.className = 'ls-touch-actions';
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label','Ενέργειες στο κείμενο');
  const choices = actions.slice();
  if (selected?.quote) choices.splice(1, 0, ['Επισήμανση φράσης', () => actions[1][1](selected)]);
  for (const [label, run] of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => { panel.hidePopover(); run(); };
    panel.append(button);
  }
  const close = () => panel.remove();
  signal?.addEventListener('abort', close, {once:true});
  panel.addEventListener('toggle', e => {
    if (e.newState === 'closed') {
      signal?.removeEventListener('abort', close);
      close();
    }
  });
  host.append(panel);
  if (held) guardRelease(panel);
  panel.showPopover();
  // Preserve native selection handles when the OS selected a word.
  if (window.getSelection()?.isCollapsed) panel.firstElementChild.focus({preventScroll:true});
}
export { onHold, selectedPhrase, paintPhrase };

export function noteButton(p, info, unavailable, b, exam, update) {
  const n = document.createElement('button');
  n.type = 'button'; n.className = b ? 'ls-note' : 'pill-button exam-note'; n.textContent = 'Σημείωση';
  const subject = info.subject || (info.exercise ? 'εκφώνησης' : 'παραγράφου');
  const paint = (on, marked = false, phrase = null) => {
    p.classList.toggle('ls-marked', marked && !phrase);
    if (phrase || p.querySelector('mark.ls-phrase')) paintPhrase(p, phrase);
    n.classList.toggle('has-note', on);
    n.textContent = marked ? 'Επισήμανση ✓' : on ? 'Η σημείωσή μου ✓' : 'Σημείωση';
    n.title = n.textContent;
    n.setAttribute('aria-label', n.textContent + (b ? ' · σημείωση και επισήμανση ' + subject : ' · ' + info.chapter));
  };
  paint(false);

  let pending;
  n.addEventListener('pointerdown', () => { pending = selectedPhrase(p); });
  n.addEventListener('pointercancel', () => { pending = null; });
  const edit = (highlight = false, selection = selectedPhrase(p)) => {
    const scope = noteScope();
    return import('./lesson-notes.mjs?v=13').then(mod => {
      if (n.isConnected && ((!info.seminar && info.course !== 'global') || p.getClientRects().length)) return mod.openNote({
        ...info, scope, snippet:p.textContent, onChange:update || paint, highlight, selection, whole:selection?.whole || (highlight && !selection)
      });
    }).catch(unavailable);
  };
  n.addEventListener('click', e => {
    void edit(false, (e.detail && pending) || selectedPhrase(p));
    pending = null;
  });
  const report = b || exam?.report;
  const actions = [
    ['Σημείωση', () => edit(false, null)],
    ['Επισήμανση ' + subject, selection => edit(true, selection || null)],
    ['Αναφορά λάθους', () => report.click()],
    ['Κλείσιμο', () => {}]
  ];
  if (report) onHold(p, actions, exam?.signal);
  const menu = () => showActions(actions, document.body, selectedPhrase(p), exam?.signal);
  return {n, paint, menu};
}

function reportTools(lesson, where, point, alias = false) {
  const reason = typeof point === 'string';
  const tools = document.createElement(reason ? 'span' : 'div');
  tools.className = 'ls-tools';
  const unavailable = () => {
    if (tools.querySelector('[role=status]')) return;
    const message = document.createElement('span');
    message.setAttribute('role','status');
    message.textContent = 'Η ενέργεια δεν φορτώθηκε. Δοκίμασε ξανά.';
    tools.append(message);
  };
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ls-report';
  if (reason) b.dataset.reasonReport = point;
  else if (alias) b.dataset.reportAlias = String(point);
  else b.dataset.reportPoint = String(point);
  b.textContent = 'Λάθος εδώ;';
  b.title = 'Αναφορά λάθους';
  b.setAttribute('aria-label', 'Λάθος εδώ; Αναφορά λάθους σε αυτό το σημείο');
  const target = reason ? {question:point} : {lesson:Number(lesson.id.slice(7)),paragraph:point};
  b.addEventListener('click', () => import('../../services/report/report.mjs?v=37').then(r=>{
    if ((!reason && !alias) || (b.isConnected && b.getClientRects().length)) r.openReport(where(),target);
  }).catch(unavailable));
  tools.append(b);
  return {tools, b, unavailable};
}

// One public reading mode for all explanations, even before an attempt.
// Controls and the 'back to theory' link stay outside the annotated passage.
function reasonNotes(item, context, question) {
  const {course, number, title} = context;
  const targets = [];
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'ls-reason-toggle';
  function review(open) {
    item.toggleAttribute('data-read-reasons',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent = open ? 'Κλείσε τις εξηγήσεις' : 'Δες όλες τις εξηγήσεις';
  }
  review(false);
  toggle.addEventListener('click',()=>review(!item.hasAttribute('data-read-reasons')));
  item.addEventListener('change',()=>review(false));
  item.addEventListener('toggle',()=>{ if (!item.open) review(false); });
  item.querySelectorAll('fieldset > p.ls-reason').forEach((reason,i)=>{
    const point = reasonLocation('L-why-' + [course,number,question,i+1].join('-'));
    if (!point) return;
    const prompt = document.createElement('span');
    prompt.dataset.reasonPoint = point.id;
    prompt.append(...[...reason.childNodes].filter(node=>!node.matches?.('button')));
    reason.prepend(prompt);
    const chapter = title + ' · ' + point.label;
    const {tools,b,unavailable} = reportTools(item,()=>chapter,point.id);
    b.setAttribute('aria-label','Λάθος εδώ; Αναφορά λάθους · ' + point.label);
    const {para} = point;
    const info = {course,lesson:number,para,chapter,locationLabel:chapter,subject:'εξήγησης · ' + point.label};
    const {n,paint} = noteButton(prompt,info,unavailable,b);
    tools.prepend(n);
    reason.append(tools);
    targets.push({prompt,para,paint,reveal:()=>{
      item.closest('.reader-fold').dataset.reasonReview = '1';
      review(true);
    }});
  });
  if (targets.length) item.querySelector('fieldset').after(toggle);
  return targets;
}

// Exercise identifiers stay separate from paragraph numbers, including added examples.
// Only authored text is a note target. Never inspect a choice or a typed answer.
function exerciseNotes(lesson, course, lessonNo, title) {
  const targets = [];
  function attach(item, prompt, point, label, where) {
    if (!prompt) return;
    const {tools, b, unavailable} = reportTools(lesson, where, point);
    b.setAttribute('aria-label', point === 90 ? 'Λάθος εδώ; Αναφορά λάθους στην άσκηση ανάκλησης'
      : 'Λάθος εδώ; Αναφορά λάθους στην ερώτηση ' + (point - 100));
    const para = 'exercise-' + point;
    const info = {course, lesson:lessonNo, para, chapter:title + ' · ' + label, exercise:true};
    const {n, paint} = noteButton(prompt, info, unavailable, b);
    tools.prepend(n);
    if (item) item.append(tools);
    else prompt.after(tools);
    targets.push({prompt, para, paint, publicId:'material-' + point});
  }
  lesson.querySelectorAll('.ls-acs-quiz .ls-check').forEach((item, i) => {
    targets.push(...reasonNotes(item,{course,number:lessonNo,title},i+1));
    const prompt = item.querySelector(':scope > summary');
    attach(item, prompt, 101 + i, 'Αυτοέλεγχος · Ερώτηση ' + (i + 1),
      () => title + ' · Αυτοέλεγχος · ' + clean(prompt.textContent).slice(0, 90));
  });
  attach(null, lesson.querySelector('.atlas-chapter-practice-inner > p:first-child'), 90,
    'Ανάκληση γνώσης', () => 'Ανάκληση γνώσης · Κεφάλαιο ' + lessonNo);
  // A caption is authored study text. Keep its controls out of the selected
  // text, the enlarged diagram and the numbered paragraph notes.
  const caption = lesson.querySelector('figure.ls-concept > figcaption');
  if (caption) {
    const prompt = document.createElement('span');
    prompt.className = 'ls-figure-text';
    prompt.append(...[...caption.childNodes].filter(node => !node.matches?.('.ls-zoom')));
    const chapter = title + ' · Σχήμα και λεζάντα';
    const {tools, b, unavailable} = reportTools(lesson, () => chapter, 88);
    b.setAttribute('aria-label', 'Λάθος εδώ; Αναφορά λάθους στο σχήμα ή τη λεζάντα');
    const para = 'diagram-caption';
    const {n, paint} = noteButton(prompt, {course, lesson:lessonNo, para, chapter, locationLabel:chapter}, unavailable, b);
    tools.prepend(n);
    caption.prepend(prompt, tools);
    targets.push({prompt, para, paint, publicId:'material-88'});
  }
  return targets;
}

// Keep the published text separate from controls, including when a caption
// is copied into the photo viewer. Only the numeric position leaves the page.
function studyTarget(lesson, context, prompt, point, label, subject) {
  const {course, number, title} = context;
  const chapter = title + ' · ' + label;
  const {tools, b, unavailable} = reportTools(lesson, () => chapter, point);
  b.setAttribute('aria-label', 'Λάθος εδώ; Αναφορά λάθους · ' + label);
  const para = 'material-' + point;
  const {n, paint} = noteButton(prompt, {course, lesson:number, para, chapter, locationLabel:chapter, subject}, unavailable, b);
  tools.prepend(n);
  prompt.after(tools);
  return {prompt, para, paint};
}

function termNotes(lesson, context) {
  const list = lesson.querySelector('dl.study-terms');
  if (!list) return [];
  const group = document.createElement('div');
  group.className = 'study-terms';
  group.setAttribute('role','group');
  group.setAttribute('aria-label',list.getAttribute('aria-label'));
  const targets = [];
  for (const row of [...list.children]) {
    const prompt = document.createElement('dl');
    prompt.className = 'study-term';
    prompt.append(...row.childNodes);
    // Keep words separate in the plain-text note preview.
    prompt.querySelector('dt')?.after(' ');
    row.append(prompt);
    group.append(row);
    const point = Number(row.dataset.termPoint);
    if (Number.isInteger(point) && point >= 191 && point <= 200) {
      targets.push(studyTarget(lesson, context, prompt, point, 'Αγγλικός όρος ' + (point - 190), 'όρου'));
    }
  }
  list.replaceWith(group);
  return targets;
}

// Published positions belong to the post, never to its date or order on screen.
const newsPoints = new Map([
  ['aha-asa-ich-guideline-2026', 92],
  ['ilcor-costr-2026', 93],
  ['rcuk-bls-2025', 94],
  ['erc-guidelines-2025', 95],
  ['aha-guidelines-2025', 96],
  ['ilcor-fa7334-aimostatika-2026', 97],
  ['ilcor-fbao-draft-2026', 98]
]);
export function newsPoint(id) {
  return newsPoints.get(id);
}

function noticeTarget(lesson, context, prompt, point, label, subject) {
  const target = studyTarget(lesson, context, prompt, point, label, subject);
  // Keep the actions beside the notice without making the headline a button.
  const row = document.createElement('div');
  row.className = 'ls-notice-line';
  prompt.before(row);
  row.append(prompt, prompt.nextElementSibling);
  return target;
}

function noticeNotes(lesson, context) {
  const targets = [];
  const change = lesson.querySelector('.ls-change:not([hidden])');
  if (change) targets.push(noticeTarget(lesson, context, change, 91, 'Επισήμανση κεφαλαίου', 'επισήμανσης κεφαλαίου'));
  const seen = new Set();
  for (const prompt of lesson.querySelectorAll('.ls-news[data-related-post]')) {
    const point = newsPoint(prompt.dataset.relatedPost);
    if (!point || seen.has(point)) continue;
    seen.add(point);
    const label = 'Ενημέρωση · ' + clean(prompt.querySelector('a')?.textContent).slice(0, 88);
    targets.push(noticeTarget(lesson, context, prompt, point, label, 'ενημέρωσης'));
  }
  return targets;
}

function imageNotes(lesson, context) {
  const targets = [];
  const warning = lesson.querySelector('.saek-source-note');
  if (warning) targets.push(studyTarget(lesson, context, warning, 99, 'Επισήμανση για τις εικόνες', 'επισήμανσης εικόνων'));
  for (const prompt of lesson.querySelectorAll('.saek-source-caption[data-image-point]')) {
    const point = Number(prompt.dataset.imagePoint);
    if (Number.isInteger(point) && point >= 181 && point <= 190) {
      targets.push(studyTarget(lesson, context, prompt, point, 'Εικόνα ' + (point - 180) + ' και λεζάντα', 'λεζάντας'));
    }
  }
  return targets;
}

function readTargets(mod, course, number, targets) {
  return mod.notedParagraphs(course, number, targets.map(t => t.prompt.textContent), {points:targets.map(t => t.para)});
}

function revealTarget(prompt) {
  const images = prompt.closest('.saek-study-images');
  const body = prompt.closest('.ls-grid:not(.ls-collapsed)');
  if (body && images && !images.classList.contains('ls-aside-on')) {
    body.querySelector('.ls-aside-tabs [data-which="images"]')?.click();
  }
  revealNote(prompt);
}

// Public return links use report numbers. Private note keys never enter the URL.
function materialLink(course, number) {
  const url = new URL(location.href);
  const review = url.searchParams.get('review');
  const point = /^material-([1-9]\d{0,2})$/.exec(review);
  if (point) {
    if (!materialHref([course,number,point[1]].join('/'))) return null;
  } else if (!/^(?:reason-[1-6]-[1-3]|exam-[a1-4]|word-(?:[ab]|c[1-6]))$/.test(review)) return null;
  url.searchParams.delete('review');
  history.replaceState(history.state, '', url);
  return review;
}

function restoreTarget({prompt, paint, para, publicId = para, reveal, reading}, row, requested) {
  paint(!!row, row?.marked, row?.phrase);
  if (!requested || (requested !== row?.returnId && requested !== publicId)) return false;
  reveal?.();
  revealTarget(reading?.() || prompt);
  return true;
}

// An offline registry retry may finish well after the lesson was opened.
// Restore these targets independently, without delaying text or exercise notes.
function lateTargets(lesson, context, restored, event, collect) {
  const {scope, course, number} = context;
  const controller = new AbortController();
  const {signal} = controller;
  for (const type of ['pointerdown','keydown','wheel','touchstart','hashchange','pagehide','ekab:study-context']) {
    window.addEventListener(type, () => controller.abort(), {capture:true, passive:true, signal});
  }
  lesson.addEventListener(event, async () => {
    try {
      const targets = collect(lesson, context);
      if (!targets.length) return;
      const mod = await import('./lesson-notes.mjs?v=13');
      const [requested, rows] = await Promise.all([restored, readTargets(mod, course, number, targets)]);
      if (scope !== noteScope() || !lesson.isConnected) return;
      const active = !signal.aborted && lesson.open && location.hash === '#' + lesson.id;
      targets.forEach((entry, i) => restoreTarget(entry, rows.get(i + 1), active && requested));
    } catch { /* The controls still work if storage is unavailable. */ }
    finally { controller.abort(); }
  }, {once:true});
}

async function restoreLesson(mod, lesson, scope, course, number, passages, exercises) {
  const [saved, practice] = await Promise.all([
    mod.notedParagraphs(course, number, passages.snippets, passages.layout),
    readTargets(mod, course, number, exercises)
  ]);
  if (scope !== noteScope() || !lesson.isConnected) return;
  const requested = lesson.open && location.hash === '#' + lesson.id
    ? materialLink(course, number) || takeReturn('saek-course-' + course + '.html#' + lesson.id) : null;
  // A return to a passage must not replace the student's unfinished quiz.
  if (requested) lesson.dataset.reasonReview = '1';
  let found = false;
  function show(entry, row) {
    if (restoreTarget(entry, row, requested)) found = true;
  }
  passages.badges.forEach((entry, i) => show(entry, saved.get(i + 1)));
  exercises.forEach((entry, i) => show(entry, practice.get(i + 1)));
  if (requested && !found) {
    if (requested.startsWith('material-')) return requested;
    const {returnRound} = await import('./round-notes.mjs?v=11');
    await returnRound(requested, lesson, course, number, scope);
    return requested;
  }
}

// A report contains no text, so a positional key reused by an inserted example
// would make an old correction appear on a different passage. Keep the legacy
// numbers before the insertion and reserve 111–180 for displaced originals.
export function reportSlots(parts) {
  let original = 0;
  return parts.map((part, i) => {
    if (part === '1') return 86;
    if (part === '2') return 87;
    original++;
    return original === i + 1 ? original : 110 + original;
  });
}

// The lightweight view leaves the 3D canvas hidden. A link to its text
// opens just that passage without switching the learner's motion setting.
function vesselReading(prompt) {
  const vessel = prompt.closest('.vessel-demo');
  const panel = document.createElement('div');
  panel.className = 'round-return';
  const label = document.createElement('strong');
  label.textContent = 'Κείμενο 3D · Ελαφριά προβολή';
  const copy = document.createElement('p');
  copy.textContent = prompt.textContent;
  panel.append(label,copy);
  return {copy, reading() {
    // The motion setting can be applied after the chapter has opened.
    if (!liteOn()) return;
    vessel.after(panel);
    const observer = new MutationObserver(() => {
      if (!vessel.hidden) {
        panel.remove();
        observer.disconnect();
      }
    });
    observer.observe(vessel,{attributes:true,attributeFilter:['hidden']});
    return copy;
  }};
}

// A second view of a passage shares the original note and report.
// Never include the learner's editable answer in a selection.
function passageNote(prompt, info, controls, copy, lesson, where, position) {
  const {tools,b,unavailable} = controls;
  if (!copy || copy.textContent !== prompt.textContent) {
    const note = noteButton(prompt,info,unavailable,b);
    tools.prepend(note.n);
    return note.paint;
  }
  const mirror = reportTools(lesson,where,position,true);
  mirror.b.setAttribute('aria-label',b.getAttribute('aria-label'));
  function update(...args) {
    original.paint(...args);
    alias.paint(...args);
  }
  const original = noteButton(prompt,info,unavailable,b,null,update);
  const alias = noteButton(copy,info,mirror.unavailable,mirror.b,null,update);
  tools.prepend(original.n);
  mirror.tools.prepend(alias.n);
  copy.after(mirror.tools);
  return update;
}

function decorate(lesson) {
  if (!lesson || lesson.dataset[KEY]) return;
  lesson.dataset[KEY] = '1';
  const index = clean(lesson.querySelector(':scope>summary .chapter-index')?.textContent);
  const heading = lesson.querySelector(':scope>summary .chapter-heading');
  const name = clean([...(heading?.childNodes || [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
  const title = clean(`Κεφάλαιο ${index} ${name}`).slice(0, 80);
  const paragraphs = [...lesson.querySelectorAll('.reader-paragraph, .lesson-more>p:not(.review-source), .check-question')];
  // Append new note targets, keeping the original paragraph numbers stable.
  paragraphs.push(...lesson.querySelectorAll('.ls-acs-core > p:not([data-core-part]), .ls-acs-case > p, .ls-acs-case > details > p'));
  const m = /saek-course-(\d\d)\.html/.exec(location.pathname), lessonNo = /lesson-(\d+)/.exec(lesson.id);
  if (!m || !lessonNo) return;
  const scope = noteScope();
  const context = {scope, course:m[1], number:lessonNo[1], title};
  const exercises = exerciseNotes(lesson, m[1], lessonNo[1], title);
  const ready = !!lesson.querySelector('.saek-source-section');
  exercises.push(...termNotes(lesson, context));
  // These additions precede the case visually but never shift its saved note or receipt.
  for (const part of [1, 2]) {
    const p = lesson.querySelector(`.ls-acs-core > p[data-core-part="${part}"]`);
    if (p) exercises.push(studyTarget(lesson, context, p, 68 + part, 'Εξήγηση · μέρος ' + part, 'εξήγησης'));
  }
  if (ready) exercises.push(...imageNotes(lesson, context));
  const noticesReady = lesson.dataset.noticesReady;
  if (noticesReady) exercises.push(...noticeNotes(lesson, context));
  const disclaimer = lesson.querySelector('.atlas-practice-disclaimer');
  if (disclaimer) exercises.push(studyTarget(lesson, context, disclaimer, 100, 'Διευκρίνιση αυτοελέγχου', 'διευκρίνισης'));
  // The original note positions and the published report numbers must not move.
  // Append extra passages in a fixed order, independently of their visual placement.
  const extraPoints = new Map();
  const extras = [
    ['.lesson-sos', 71, 'Σημείο SOS'],
    ['.knowledge-check .check-answer', 72, 'Ενδεικτική απάντηση'],
    ['.expanded-theory-2026 > p', 73, 'Αναλυτική κατανόηση'],
    ['.study-dialogue .study-pair', 74, 'Αγγλικός διάλογος'],
    ['.study-dialogue .study-meaning', 75, 'Απόδοση διαλόγου'],
    ['.study-dialogue > details > p', 76, 'Εξήγηση διαλόγου'],
    ['.lesson-more > details > p', 77, 'Απάντηση στην εμβάθυνση'],
    ['.chapter-safety', 78, 'Προειδοποίηση κεφαλαίου'],
    ['.ls-acs-case blockquote', 79, 'Περιγραφή περιστατικού'],
    ['.lesson-process > ol', 80, 'Πρακτική σειρά'],
    ['.lesson-process > p', 81, 'Σημείωση πρακτικής σειράς'],
    ['.vessel-demo > p:not(.vessel-hint)', 82, 'Επεξήγηση σχήματος'],
    ['.vessel-demo > .vessel-hint', 83, 'Χειρισμός σχήματος'],
    ['.ls-focus', 84, 'Ερώτηση προσανατολισμού'],
    ['.saek-study-text > p.small.muted', 85, 'Σημείωση μελέτης']
  ];
  for (const [selector, slot, label] of extras) {
    const p = lesson.querySelector(selector);
    if (!p || paragraphs.includes(p)) continue;
    extraPoints.set(p, {slot, label});
    paragraphs.push(p);
  }
  const badges = [];
  const snippets = paragraphs.map(p => p.textContent);
  const parts = paragraphs.map(p => p.dataset.examplePart);
  const slots = reportSlots(parts);
  const layout = parts.some(Boolean) ? {snippets, parts} : null;
  paragraphs.forEach((p, i) => {
    const extra = extraPoints.get(p) || (parts[i] && {label:'Παράδειγμα · μέρος ' + parts[i]});
    const where = () => extra ? title + ' · ' + extra.label : `${title} · ${p.classList.contains('check-question') ? 'ερώτηση' : 'παράγραφος'} ${i + 1}: «${clean(p.textContent).slice(0, 60)}»`;
    const position = extra?.slot ?? slots[i];
    const controls = reportTools(lesson, where, position);
    if (extra) controls.b.setAttribute('aria-label', 'Λάθος εδώ; Αναφορά λάθους · ' + extra.label);
    const info = {course: m[1], lesson: lessonNo[1], para: i + 1, chapter: title, layout};
    const vessel = (position === 82 || position === 83) && vesselReading(p);
    const copy = position === 71 ? lesson.querySelector('.atlas-practice-reference') : vessel?.copy;
    const paint = passageNote(p,info,controls,copy,lesson,where,position);
    badges.push({prompt:p, paint, publicId:'material-' + position, reading:vessel?.reading});
    p.after(controls.tools);
  });
  const restored = import('./lesson-notes.mjs?v=13').then(mod =>
    restoreLesson(mod, lesson, scope, m[1], lessonNo[1], {snippets, layout, badges}, exercises)
  ).catch(() => {});
  if (!ready) lateTargets(lesson, context, restored, 'saek:images-ready', imageNotes);
  if (!noticesReady) lateTargets(lesson, context, restored, 'saek:notices-ready', noticeNotes);
}
if (typeof window !== 'undefined') watchNoteScope(() => {
  for (const mark of document.querySelectorAll('mark.ls-phrase')) mark.replaceWith(...mark.childNodes);
  for (const p of document.querySelectorAll('.ls-marked')) p.classList.remove('ls-marked');
  for (const button of document.querySelectorAll('.ls-note.has-note,.exam-note.has-note')) {
    button.classList.remove('has-note');
    button.title = button.textContent = 'Σημείωση';
    button.setAttribute('aria-label','Σημείωση και επισήμανση');
  }
});
// Wait for the recall prompt and the mobile exercise handler before consuming a return link.
export function initLessonReports() {
  document.addEventListener('toggle', e => {
    if (e.target.matches?.('details.reader-fold[id^="lesson-"]') && e.target.open) decorate(e.target);
  }, true);
  document.querySelectorAll('details.reader-fold[open][id^="lesson-"]').forEach(decorate);
}
