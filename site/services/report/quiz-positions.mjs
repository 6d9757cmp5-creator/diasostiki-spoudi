import { topicHref, topicPoints } from './urgent-points.mjs';

// The same finite set is shared by all learners. A position describes the
// generation instruction, never a document, an answer or a specific attempt.
export const quizSteps = Object.freeze(['Βασική έννοια', 'Κατανόηση', 'Διάκριση']);
const positions = new Map();
for (const topic of [null, ...topicPoints()]) {
  const page = topic ? 'protocols.html' : 'pdf-library.html';
  const href = topic ? topicHref(topic) : page;
  quizSteps.forEach((step, index) => {
    const number = index + 1;
    const id = 'Q-' + (topic ? topic.slice(4) : 'pdf') + '-' + number;
    positions.set(id, Object.freeze({id, page, href, step, number}));
  });
}

export function quizPosition(page, id) {
  const item = positions.get(id);
  return item && item.page === page ? item : null;
}
