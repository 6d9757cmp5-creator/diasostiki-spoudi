import {FORMATS, remaining} from './core.mjs';

export const practicalMinutes = 120;

function validPractical(s) {
  const sc = s.scenario;
  return typeof sc?.id === 'string' && typeof sc.title === 'string' && typeof sc.focus === 'string'
    && Array.isArray(sc.steps) && sc.steps.length > 0 && sc.steps.every(step=>typeof step==='string')
    && typeof s.answer === 'string' && Array.isArray(s.checked);
}

function validWritten(s) {
  return Array.isArray(s.topics) && s.topics.length > 0 && s.topics.length <= 10
    && Number.isInteger(s.at) && s.at >= 0 && s.at < s.topics.length
    && Array.isArray(s.answers) && s.answers.length === s.topics.length
    && s.answers.every(a=>typeof a === 'string')
    && s.topics.every(q=>q?.section === s.type && typeof q.id === 'string'
      && typeof q.question === 'string' && typeof q.answer === 'string');
}

// Validate before both advertising and following a shortcut. Never write to the saved attempt here.
export function validAttempt(s, type, now = Date.now()) {
  if (!s || s.type !== type || s.done !== false || !Number.isSafeInteger(s.startedAt)
    || s.startedAt <= 0 || s.startedAt > now) return false;
  if (type === 'practical') return validPractical(s);
  return (type === 'saek' || type === 'eoppep') && validWritten(s);
}

export function runningAttempt(s, type, now = Date.now()) {
  if (!validAttempt(s,type,now)) return false;
  return remaining(s.startedAt,type === 'practical' ? practicalMinutes : FORMATS[type].minutes,now) > 0;
}

export function shouldResume(s) {
  return new URLSearchParams(location.search).get('resume') === '1'
    || history.state?.examStart === s.startedAt
    || performance.getEntriesByType('navigation')[0]?.type === 'reload';
}
