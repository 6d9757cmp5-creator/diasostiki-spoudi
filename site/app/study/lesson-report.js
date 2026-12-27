/**
 * R4-57: a small «Λάθος εδώ;» button after every paragraph of a lesson. It opens the existing report form already
 * pointing at the exact place (chapter, paragraph number, first words). Nothing else about the user is sent.
 */
import { noteScope, watchNoteScope, takeReturn, revealNote } from './note-return.mjs?v=1';
const KEY = 'lsReportDone';
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
// Read the selection before opening the dialog, including selections crossing inline elements.
function selectedPhrase(p) {
  const selection = window.getSelection();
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
  const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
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
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    const mark = document.createElement('mark');
    mark.className = 'ls-phrase';
    range.surroundContents(mark);
  }
}
// Wait for release so a drag, pinch or cancelled touch never opens the menu.
function onHold(paragraph, actions) {
  if (!HTMLElement.prototype.showPopover) return;
  paragraph.addEventListener('pointerdown', start => {
    if (!start.isPrimary || start.pointerType === 'mouse' || start.button !== 0 ||
        start.target.closest('a,button,input,label,select,textarea,summary,[contenteditable]')) return;
    const controller = new AbortController();
    const options = {signal: controller.signal, capture: true};
    const cancel = () => controller.abort();
    const moved = e => Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 10;
    for (const type of ['pointercancel','pointerdown','scroll','pagehide','visibilitychange']) {
      window.addEventListener(type, cancel, options);
    }
    window.addEventListener('pointermove', e => { if (moved(e)) cancel(); }, options);
    window.addEventListener('pointerup', e => {
      cancel();
      if (e.pointerId === start.pointerId && !moved(e) && e.timeStamp - start.timeStamp >= 450) {
        showActions(actions, paragraph.closest('dialog[open]') || document.body, selectedPhrase(paragraph));
      }
    }, options);
  });
}
function showActions(actions, host, selected) {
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
  panel.addEventListener('toggle', e => { if (e.newState === 'closed') panel.remove(); });
  host.append(panel);
  panel.showPopover();
  // Preserve native selection handles when the OS selected a word.
  if (window.getSelection()?.isCollapsed) panel.firstElementChild.focus({preventScroll:true});
}
function noteButton(p, info, unavailable, b) {
  const n = document.createElement('button');
  n.type = 'button'; n.className = b ? 'ls-note' : 'pill-button exam-note'; n.textContent = 'Σημείωση';
  const paint = (on, marked = false, phrase = null) => {
    p.classList.toggle('ls-marked', marked && !phrase);
    if (phrase || p.querySelector('mark.ls-phrase')) paintPhrase(p, phrase);
    n.classList.toggle('has-note', on);
    n.textContent = marked ? 'Επισήμανση ✓' : on ? 'Η σημείωσή μου ✓' : 'Σημείωση';
    n.title = n.textContent;
    n.setAttribute('aria-label', n.textContent + (b ? ' · σημείωση και επισήμανση παραγράφου' : ' · ' + info.chapter));
  };
  paint(false);

  let pending;
  n.addEventListener('pointerdown', () => { pending = selectedPhrase(p); });
  n.addEventListener('pointercancel', () => { pending = null; });
  const edit = (highlight = false, selection = selectedPhrase(p)) => {
    const scope = noteScope();
    return import('./lesson-notes.mjs?v=6').then(mod => {
      if (n.isConnected) return mod.openNote({
        ...info, scope, snippet:p.textContent, onChange:paint, highlight, selection, whole:selection?.whole || (highlight && !selection)
      });
    }).catch(unavailable);
  };
  n.addEventListener('click', e => {
    void edit(false, (e.detail && pending) || selectedPhrase(p));
    pending = null;
  });
  if (b) onHold(p, [
    ['Σημείωση', () => edit(false, null)],
    ['Επισήμανση παραγράφου', selection => edit(true, selection || null)],
    ['Αναφορά λάθους', () => b.click()],
    ['Κλείσιμο', () => {}]
  ]);
  return {n, paint};
}

export async function examHighlights(id) {
  const question = document.getElementById('catalogReaderQuestion');
  const answer = document.getElementById('catalogReaderAnswer');
  if (!/^EOP-[AB]-[0-9]{3}$/.test(id) || !answer || question?.dataset.reportQuestion !== id) return;
  const scope = noteScope();
  const nodes = [question, answer];
  const info = 'ΕΟΠΠΕΠ · ' + (id[4] === 'A' ? 'Α' : 'Β') + ' · Ερώτηση ' + Number(id.slice(6));
  const buttons = nodes.map((p, index) => {
    document.getElementById(p.id + 'Note')?.remove();
    p.classList.remove('ls-marked');
    const chapter = info + (index ? ' · Ενδεικτική απάντηση' : '');
    const {n, paint} = noteButton(p, {course:'eoppep', lesson:id, para:index + 1, chapter},
      () => { n.textContent = 'Δοκίμασε ξανά'; });
    n.id = p.id + 'Note';
    p.after(n);
    return {n, paint};
  });
  const {notedParagraphs} = await import('./lesson-notes.mjs?v=6');
  const saved = await notedParagraphs('eoppep', id, nodes.map(p => p.textContent));
  if (scope !== noteScope() || !buttons[0].n.isConnected || question.dataset.reportQuestion !== id) return;
  const requested = takeReturn('theory.html?question=' + id);
  buttons.forEach(({n, paint}, i) => {
    if (n.isConnected && question.dataset.reportQuestion === id) {
      const row = saved.get(i + 1);
      paint(!!row, row?.marked, row?.phrase);
      if (requested && requested === row?.returnId) revealNote(nodes[i]);
    }
  });
  const field = requested === 'readerNotes' ? 'catalogReaderPersonalNotes' : requested === 'sosNotes' ? 'catalogReaderSosNotes' : null;
  if (field) {
    const control = document.getElementById(field);
    if (control?.value.trim()) revealNote(control);
  }
}
function decorate(lesson) {
  if (!lesson || lesson.dataset[KEY]) return;
  lesson.dataset[KEY] = '1';
  const index = clean(lesson.querySelector(':scope>summary .chapter-index')?.textContent);
  const heading = lesson.querySelector(':scope>summary .chapter-heading');
  const name = clean([...(heading?.childNodes || [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
  const title = clean(`Κεφάλαιο ${index} ${name}`).slice(0, 80);
  const paragraphs = [...lesson.querySelectorAll('.reader-paragraph, .lesson-more>p, .check-question')];
  // Append new note targets, keeping the original paragraph numbers stable.
  paragraphs.push(...lesson.querySelectorAll('.ls-acs-core > p, .ls-acs-case > p, .ls-acs-case > details > p'));
  const m = /saek-course-(\d\d)\.html/.exec(location.pathname), lessonNo = /lesson-(\d+)/.exec(lesson.id);
  function reportTools(where, point) {
    const tools = document.createElement('div');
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
    b.textContent = 'Λάθος εδώ;';
    b.title = 'Αναφορά λάθους';
    b.setAttribute('aria-label', 'Λάθος εδώ; Αναφορά λάθους σε αυτό το σημείο');
    b.addEventListener('click', () => import('../../services/report/report.mjs?v=5').then((r) => r.openReport(where(), {lesson:Number(lessonNo?.[1]),paragraph:point})).catch(unavailable));
    tools.append(b);
    return {tools, b, unavailable};
  }
  // 101–200 are reserved for the chapter's graded practice. Never renumber saved paragraph notes.
  lesson.querySelectorAll('.ls-acs-quiz .ls-check').forEach((item, i) => {
    const prompt = clean(item.querySelector(':scope > summary')?.textContent);
    const {tools, b} = reportTools(() => `${title} · Αυτοέλεγχος · ${prompt.slice(0, 90)}`, 101+i);
    b.setAttribute('aria-label', `Λάθος εδώ; Αναφορά λάθους στην ερώτηση ${i+1}`);
    item.append(tools);
  });
  // Fixed slots separate these blocks from old paragraph notes and quiz slots 101–106.
  const extras = [
    ['.lesson-sos', 71, 'Σημείο SOS'],
    ['.knowledge-check .check-answer', 72, 'Ενδεικτική απάντηση'],
    ['.expanded-theory-2026 > p', 73, 'Αναλυτική κατανόηση']
  ];
  for (const [selector, slot, label] of extras) {
    lesson.querySelectorAll(selector).forEach((p, index) => {
      if (paragraphs.includes(p)) return;
      const name = index ? label + ' ' + (index + 1) : label;
      const {tools, b} = reportTools(() => title + ' · ' + name, slot + index);
      b.setAttribute('aria-label', 'Λάθος εδώ; Αναφορά λάθους · ' + name);
      p.after(tools);
    });
  }
  const scope = noteScope();
  const badges = [];
  const snippets = paragraphs.map(p => p.textContent);
  const parts = paragraphs.map(p => p.dataset.examplePart);
  const layout = parts.some(Boolean) ? {snippets, parts} : null;
  paragraphs.forEach((p, i) => {
    const where = () => `${title} · ${p.classList.contains('check-question') ? 'ερώτηση' : 'παράγραφος'} ${i + 1}: «${clean(p.textContent).slice(0, 60)}»`;
    const {tools, b, unavailable} = reportTools(where, i+1);
    if (m && lessonNo) {
      const {n, paint} = noteButton(p, {course: m[1], lesson: lessonNo[1], para: i + 1, chapter: title, layout}, unavailable, b);
      badges.push([i + 1, paint]);
      tools.prepend(n);
    }
    p.after(tools);
  });
  if (!m || !lessonNo) return;
  import('./lesson-notes.mjs?v=6').then(mod => mod.notedParagraphs(m[1], lessonNo[1], snippets, layout)).then(set => {
    if (scope !== noteScope() || !lesson.isConnected) return;
    const requested = lesson.open && location.hash === '#' + lesson.id
      ? takeReturn('saek-course-' + m[1] + '.html#' + lesson.id) : null;
    for (const [pos,paint] of badges) {
      const row = set.get(pos);
      paint(!!row,row?.marked,row?.phrase);
      if (requested && requested === row?.returnId) revealNote(paragraphs[pos-1]);
    }
  }).catch(() => {});
}
watchNoteScope(() => {
  for (const mark of document.querySelectorAll('mark.ls-phrase')) mark.replaceWith(...mark.childNodes);
  for (const p of document.querySelectorAll('.ls-marked')) p.classList.remove('ls-marked');
  for (const button of document.querySelectorAll('.ls-note.has-note,.exam-note.has-note')) {
    button.classList.remove('has-note');
    button.title = button.textContent = 'Σημείωση';
    button.setAttribute('aria-label','Σημείωση και επισήμανση');
  }
});
const lessons = () => document.querySelectorAll('details.reader-fold[id^="lesson-"]');
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.reader-fold[id^="lesson-"]') && e.target.open) decorate(e.target); }, true);
lessons().forEach((l) => { if (l.open) decorate(l); });
