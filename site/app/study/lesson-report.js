/**
 * R4-57: a small «Λάθος εδώ;» button after every paragraph of a lesson. It opens the existing report form already
 * pointing at the exact place (chapter, paragraph number, first words). Nothing else about the user is sent.
 */
const KEY = 'lsReportDone';
const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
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
        showActions(actions, paragraph.closest('dialog[open]') || document.body);
      }
    }, options);
  });
}
function showActions(actions, host) {
  const panel = document.createElement('div');
  panel.popover = 'auto';
  panel.className = 'ls-touch-actions';
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label','Ενέργειες στο κείμενο');
  for (const [label, run] of actions) {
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
function decorate(lesson) {
  if (!lesson || lesson.dataset[KEY]) return;
  lesson.dataset[KEY] = '1';
  const index = clean(lesson.querySelector(':scope>summary .chapter-index')?.textContent);
  const heading = lesson.querySelector(':scope>summary .chapter-heading');
  const name = clean([...(heading?.childNodes || [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' '));
  const title = clean(`Κεφάλαιο ${index} ${name}`).slice(0, 80);
  const paragraphs = [...lesson.querySelectorAll('.reader-paragraph, .lesson-more>p, .check-question')];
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
  const badges = [];
  paragraphs.forEach((p, i) => {
    const where = () => `${title} · ${p.classList.contains('check-question') ? 'ερώτηση' : 'παράγραφος'} ${i + 1}: «${clean(p.textContent).slice(0, 60)}»`;
    const {tools, b, unavailable} = reportTools(where, i+1);
    if (m && lessonNo) {
      const n = document.createElement('button');
      n.type = 'button'; n.className = 'ls-note'; n.textContent = 'Σημείωση';
      const paint = (on, marked = false) => {
        p.classList.toggle('ls-marked', marked);
        n.classList.toggle('has-note', on);
        n.textContent = marked ? 'Επισήμανση ✓' : on ? 'Η σημείωσή μου ✓' : 'Σημείωση';
        n.title = n.textContent;
        n.setAttribute('aria-label', n.textContent + ' · σημείωση και επισήμανση παραγράφου');
      };
      paint(false);
      badges.push([i + 1, paint]);
      const edit = (highlight = false) => import('./lesson-notes.mjs?v=3').then((mod) => mod.openNote({
        course: m[1], lesson: lessonNo[1], para: i + 1, chapter: title, snippet: clean(p.textContent), onChange: paint, highlight
      })).catch(unavailable);
      n.addEventListener('click', () => edit());
      onHold(p, [
        ['Σημείωση', () => edit()],
        ['Επισήμανση παραγράφου', () => edit(true)],
        ['Αναφορά λάθους', () => b.click()],
        ['Κλείσιμο', () => {}]
      ]);
      tools.prepend(n);
    }
    p.after(tools);
  });
  if (m && lessonNo) import('./lesson-notes.mjs?v=3').then((mod) => mod.notedParagraphs(m[1], lessonNo[1], paragraphs.map(p => p.textContent))).then((set) => badges.forEach(([n, paint]) => paint(set.has(n), set.get(n)))).catch(() => {});
}
const lessons = () => document.querySelectorAll('details.reader-fold[id^="lesson-"]');
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.reader-fold[id^="lesson-"]') && e.target.open) decorate(e.target); }, true);
lessons().forEach((l) => { if (l.open) decorate(l); });
