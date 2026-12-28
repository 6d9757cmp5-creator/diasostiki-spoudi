// Public keys only. Keep these slots stable when a list or an exercise moves.
const points = new Map();
const methods = new Map();
function add(page, id, key, details = {}) {
  const point = Object.freeze({page, id, key, href:page + '#' + id, ...details});
  points.set(id, point);
  return point;
}
const plan = 'study-plan.html';
for (const key of ['scope','recall','spacing','review']) {
  methods.set(key, add(plan, 'L-plan-' + key, key));
}
const techniques = [
  'practice-testing', 'distributed-practice', 'spacing-gap', 'elaborative-interrogation',
  'self-explanation', 'interleaved-practice', 'summarization', 'highlighting',
  'keyword-mnemonic', 'imagery', 'rereading'
];
techniques.forEach((key, index) => {
  methods.set(key, add(plan, 'L-plan-t' + (index + 1), key));
});

add('mentor-ecg.html', 'L-ecg-count', 'count');
add('mentor-ecg.html', 'L-ecg-hint', 'hint');
// The slider has 19 synthetic presets. Never accept a measurement or a file name.
for (let rate = 45; rate <= 135; rate += 5) {
  add('mentor-ecg.html', 'L-rate-' + rate, 'rate-' + rate, {rate});
}

// Reuse the original five report IDs. Explanations have independent notes
// and contain only the synthetic strip's fixed calculation.
for (let i = 1; i <= 5; i++) {
  const exercise = 'strip-' + i;
  add('mentor-ecg.html', 'L-' + exercise, exercise, {exercise});
  add('mentor-ecg.html', 'L-qrs-' + i, 'why-' + exercise, {exercise, explanation:true});
}

export const methodLocation = id => points.get(id);
export const methodPoints = () => [...points.keys()];
export const planPoint = key => methods.get(key);
export const stripPoint = (id, explanation = false) => {
  const point = points.get('L-' + id);
  if (!point?.exercise || point.exercise !== id) return;
  return explanation ? points.get('L-qrs-' + id.slice(6)) : point;
};
