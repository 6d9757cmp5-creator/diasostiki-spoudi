/** Shared local progress rules for the exam calendar and Home. */
import '../../app/study/study-scheduler.js';
import { examItems, buildAgenda } from './plan.mjs';

export const THEORY_KEY = 'ekab-eoppep-official-v15';
export const PRACTICAL_KEY = 'ekab.study.practical.v1';

function stored(read, key) {
  try { return JSON.parse(read(key)) || {}; } catch { return {}; }
}

export function completed(type, items, read, today = new Date()) {
  let has;
  if (type === 'eoppep-theory') {
    const state = stored(read, THEORY_KEY);
    has = id => {
      const row = state[id];
      const at = row?.readCompletedAt;
      return (typeof at === 'string' && Number.isFinite(Date.parse(at))) ||
        globalThis.EkabStudyScheduler.evaluate(row, today).studied;
    };
  } else if (type === 'eoppep-practical') {
    const ticks = stored(read, PRACTICAL_KEY);
    has = id => Boolean(ticks[id]);
  } else {
    has = id => read('ekab.saek.read.v1.' + id.replace(':', '.')) === '1';
  }
  return new Set(items.filter(item => has(item.id)).map(item => item.id));
}

export function agendaFor(exam, bank, read, today = new Date()) {
  const items = examItems(exam, bank);
  const done = completed(exam.type, items, read, today);
  return { items, done, ...buildAgenda({exam, items, done, today}) };
}
