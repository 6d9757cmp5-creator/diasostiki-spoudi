// The static study cards and the generated quiz on the same page are separate.
const topics = new Set('chest palpitations dyspnea airway trauma bleeding stroke consciousness pediatric obstetric mci transport'.split(' ').map(id => 'L-t-' + id));
export const topicPoints = () => [...topics];
export const isTopicPoint = point => topics.has(point);
export const topicHref = point => topics.has(point) ? 'protocols.html?topic=' + point.slice(4) : '';

// Each step reuses three seminar answers. The fourth (case) is never displayed.
export function isAlgorithmPoint(point) {
  return typeof point === 'string' && /^S1-(?:bls|pbls|ils|phtls|als)-W(?:0[1-9]|[1-3][0-9]|4[0-8])$/.test(point)
    && Number(point.slice(-2)) % 4 !== 0;
}
