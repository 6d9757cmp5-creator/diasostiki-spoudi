import {explanationFor} from '../../services/report/explanation-points.mjs';

export function showReferences(panel, question, heading = 'Πηγές συμπληρωματικής άσκησης') {
  const node = (tag, text) => { const n = document.createElement(tag); if (text != null) n.textContent = text; return n; };
  const refs = (question.evidence || []).filter(r => typeof r.url === 'string' && r.url.startsWith('https://'));
  if (question.source?.startsWith('https://') && !refs.some(r => r.url === question.source)) {
    refs.push({url:question.source});
  }
  if (!refs.length) return;
  const details = node('details');
  details.className = 'compact-sources';
  const point = explanationFor(question.id);
  if (point) details.dataset.points = question.id + ' ' + point.id;
  details.append(node('summary', heading));
  for (const ref of refs) {
    const row = node('p');
    const link = node('a', ref.title || new URL(ref.url).hostname);
    link.href = ref.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
    if (ref.location) row.append(node('small', ref.location));
    details.append(row);
  }
  panel.append(details);
  return details;
}
