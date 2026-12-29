// Resolve only published identifiers. No attempt, result or address from
// storage is ever copied to the report or used to navigate from the notice.
import {isGlobalPoint, isGlobalPassage} from './global-points.mjs';
import {catalogPoint} from './catalog-points.mjs';
import {explanationFor} from './explanation-points.mjs';
import {practicalStep, isPharmaPoint} from './lab-points.mjs?v=22';
import {alternateWording} from './reason-points.mjs?v=4';
import {atlasPage, isAtlasPoint} from './atlas-points.mjs?v=3';
import {quizPosition} from './quiz-positions.mjs';
import {topicHref} from './urgent-points.mjs';
import {lawLocation} from './law-points.mjs';

import { seminarTarget } from './seminar-points.mjs';

// The client keeps the point and, for shared passages, its origin. Reports include a
// route, which must be able to display that bank before adding its link.
export function pharmaHref(id) {
  if (typeof id !== 'string' || (!/^L-ph-(?:0[1-9]|1[0-2])$/.test(id) && !isPharmaPoint(id))) return '';
  return 'farmaka.html?review=' + id + '#phReview';
}

// Only a public generation step is reproducible. The PDF, prompt, answer and
// attempt never belong in the URL or in the receipt.
export function quizReview(id, page) {
  const step = page === undefined
    ? quizPosition('protocols.html',id) || quizPosition('pdf-library.html',id)
    : quizPosition(page,id);
  if (step) return {...step, href:step.href + (step.page === 'pdf-library.html' ? '?' : '&') + 'review=' + step.id};
}

export function questionHref(id, page) {
  if (typeof id !== 'string') return '';
  if (id.startsWith('A-')) return isAtlasPoint(id, page === undefined ? atlasPage : page)
    ? atlasPage + '?review=' + id : '';
  if (id.startsWith('Q-')) return quizReview(id,page)?.href || '';
  if (!page || page === 'farmaka.html') {
    const href = pharmaHref(id);
    if (href) return href;
  }
  if (id.startsWith('S1-')) return seminarTarget(id, page)?.href || '';
  if (isGlobalPoint(id, page || 'global-standard.html')) {
    const lesson = isGlobalPassage(id) ? '#' + id.slice(2,7) : '';
    return 'global-standard.html?review=' + id + lesson;
  }
  const answer = catalogPoint(id);
  if (answer) {
    if (page && !['theory.html','exam-sim.html','pentalepto.html','placement.html'].includes(page)) return '';
    return 'theory.html?question=' + id + '#' + answer.slice(0,-1) + 'q';
  }
  const extra = explanationFor(id);
  if (extra) return 'theory.html?mode=exam&section=practice&type=mcq&exercise=' + id + '#' + extra.id + '-q';
  const prompt = /^eoppep-practical-([1-6])$/.exec(id);
  if (prompt) return 'practical_exam.html?review=prompt#practice-P0' + prompt[1];
  const step = /^L-practice-([1-6])-([1-9])$/.exec(id);
  if (step && practicalStep(Number(step[1]), Number(step[2])) === id) {
    return 'practical_exam.html?review=step-' + step[2] + '#practice-P0' + step[1];
  }
  const bank = alternateWording(id);
  if (bank?.slot === 'retry') {
    if (page && page !== bank.page && !['saek-exams.html','exam-sim.html','pentalepto.html','placement.html'].includes(page)) return '';
    return bank.page + '?review=word-a#lesson-' + bank.lesson;
  }
  const topic = topicHref(id);
  if (topic) return topic + '#' + id;
  return lawLocation(id)?.href || '';
}
