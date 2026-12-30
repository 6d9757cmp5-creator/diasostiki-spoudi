import {practicalPoint, practicalNote, practicalReport} from './practical-points.mjs?v=2';
import {activePrompt} from '../../app/study/active-prompt.mjs?v=1';
import {attachNote} from '../../app/study/round-notes.mjs?v=3';
import {takeReturn, revealNote, noteScope} from '../../app/study/note-return.mjs?v=3';

const promptText = scenario => scenario.title + ': ' + scenario.focus;
let published;
async function scenarios() {
  published ??= fetch(new URL('practical.json', import.meta.url)).then(r => r.json());
  try { return await published; }
  catch (error) { published = null; throw error; }
}

async function annotate(host, scenario, report, signal, requested) {
  const point = practicalPoint(scenario.id);
  const scope = noteScope();
  await Promise.all([...host.querySelectorAll('[data-practical-slot]')].map(async passage => {
    const index = Number(passage.dataset.practicalSlot);
    const info = practicalNote(point, index);
    // A resumed attempt can contain an older version of a step. Don't attach its
    // text to a new step or read anything from the student's written answer.
    if (!info || passage.textContent !== (index ? scenario.steps[index - 1] : promptText(scenario))) return;
    if (index === 0 && host.querySelector('#simA')) {
      activePrompt(info,passage,report,signal);
      return;
    }
    const target = index ? practicalReport(point, index) : report;
    if (index) {
      passage.closest('li').append(target);
      signal.addEventListener('abort', () => target.remove(), {once:true});
    }
    const row = await attachNote(info, passage, target, signal, button => target.before(button));
    if (requested && requested === row?.returnId && scope === noteScope() && location.hash === '#' + point.anchor) {
      revealNote(passage);
    }
  }));
}

export async function reviewPractical(root, id, report, signal) {
  const scenario = (await scenarios()).find(q => q.id === id);
  if (!scenario || signal.aborted || !report.isConnected) return;
  await annotate(root, scenario, report, signal);
}

async function prepareReader(scenario) {
  const point = practicalPoint(scenario.id);
  if (!point) return;
  const host = document.getElementById(point.anchor);
  const list = host?.querySelector('ol.practical-verified-list');
  if (!list || list.children.length !== point.steps) return;
  const requested = location.hash === '#' + point.anchor ? takeReturn(point.href) : null;
  const prompt = document.createElement('p');
  prompt.dataset.practicalSlot = '0';
  prompt.textContent = promptText(scenario);
  const tools = document.createElement('div');
  tools.className = 'review-tools';
  const report = practicalReport(point);
  tools.append(report);
  list.before(prompt, tools);
  [...list.children].forEach((item, index) => {
    const passage = document.createElement('span');
    passage.dataset.practicalSlot = String(index + 1);
    passage.append(...item.childNodes);
    item.append(passage);
  });
  // The fragment still opens the native disclosure. Only the matching
  // public step may receive focus, never an answer from a saved simulation.
  if (!requested && location.hash === '#' + point.anchor) {
    const review = new URLSearchParams(location.search).get('review');
    const index = review === 'prompt' ? 0 : Number(/^step-([1-9])$/.exec(review)?.[1]);
    if (practicalNote(point, index)) {
      const row = host.querySelector('[data-practical-slot="' + index + '"]');
      if (row?.textContent === (index ? scenario.steps[index-1] : promptText(scenario))) revealNote(row);
    }
  }
  const controller = new AbortController();
  await annotate(host, scenario, report, controller.signal, requested);
}

if (document.getElementById('practical-scenarios')) {
  scenarios().then(bank => Promise.all(bank.map(prepareReader))).catch(() => {});
}
