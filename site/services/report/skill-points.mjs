// Each numeric code and source slot is permanent. Keep receipt IDs within 18 characters.
// Keep the original question ID, and append a stable key for each part.
// The lookup uses step IDs in a fixed, non-solution order. Append only.
const skills = new Map();
const itemByExercise = new Map();
// The extra slots are limited to published text. Zero is the explanation
// for the entire exercise, positive numbers refer to individual items.
function registerSkills(code,lab,topic,exercise,count,explanations,hasGoal,steps = []) {
  const page = 'mentor-' + lab + '.html';
  const base = 'L-' + exercise;
  const ids = new Map();
  function add(id,key) {
    const href = page + '?topic=' + topic + '#' + id;
    const explanation = typeof key === 'string' && key.startsWith('why');
    const point = Object.freeze({id,page,topic,exercise,key,href,explanation});
    skills.set(id,point);
    ids.set(key,point);
  }
  add(base,null);
  for (let i=1;i<=count;i++) {
    const key = steps.length ? steps[i-1] : i;
    add('L-sk-' + code + '-' + i,key);
  }
  if (hasGoal) add('L-sk-' + code + '-g','goal');
  const slots = explanations === 'all' ? Array.from({length:count},(_,i)=>i+1) : explanations;
  for (const n of slots) add('L-sk-' + code + '-w' + n,'why' + n);
  itemByExercise.set(exercise,ids);
}
registerSkills(1, 'airway', 'anatomy', 'anatomy-label', 6, [0, 1, 2, 3, 6], true);
registerSkills(2, 'airway', 'anatomy', 'air-path', 7, [0], false, ['alveoli', 'bronchi', 'bronchioles', 'larynx', 'nose', 'pharynx', 'trachea']);
registerSkills(3, 'airway', 'anatomy', 'child-adult', 5, 'all', false);
registerSkills(4, 'airway', 'assessment', 'a-or-b', 8, 'all', true);
registerSkills(5, 'airway', 'assessment', 'assessment-traps', 5, 'all', false);
registerSkills(6, 'airway', 'assessment', 'choking-order', 5, [0], false, ['abdominal', 'back', 'cough', 'cpr', 'repeat']);
registerSkills(7, 'airway', 'bvm', 'bvm-parts', 4, [0, 1, 3, 4], true);
registerSkills(8, 'airway', 'bvm', 'bvm-practice', 7, 'all', false);
registerSkills(9, 'airway', 'oxygen', 'o2-devices', 6, 'all', true);
registerSkills(10, 'airway', 'oxygen', 'o2-concentration', 4, 'all', false);
registerSkills(11, 'airway', 'oxygen', 'o2-safety', 6, 'all', false);
registerSkills(12, 'airway', 'adjuncts', 'adjunct-id', 4, 'all', true);
registerSkills(13, 'airway', 'adjuncts', 'adjunct-rules', 7, 'all', false);
registerSkills(14, 'airway', 'adjuncts', 'suction-order', 5, [0], false, ['gather', 'insert', 'measure', 'reassess', 'withdraw']);
registerSkills(15, 'auscultation', 'lung', 'lung-listen', 10, 'all', true);
registerSkills(16, 'auscultation', 'lung', 'lung-terms', 5, 'all', false);
registerSkills(17, 'auscultation', 'heart', 'heart-count-1', 2, [0], true);
registerSkills(18, 'auscultation', 'heart', 'heart-count-2', 2, [0], false);
registerSkills(19, 'auscultation', 'heart', 'heart-extra', 5, 'all', false);
registerSkills(20, 'auscultation', 'heart', 'heart-terms', 4, 'all', false);
registerSkills(21, 'auscultation', 'sites', 'heart-sites', 5, 'all', true);
registerSkills(22, 'auscultation', 'sites', 'lung-sites', 4, 'all', false);
registerSkills(23, 'auscultation', 'sites', 'technique', 4, 'all', false);
registerSkills(24, 'auscultation', 'technical', 'assessable', 5, 'all', true);
registerSkills(25, 'auscultation', 'technical', 'noise-causes', 5, 'all', false);
registerSkills(26, 'auscultation', 'technical', 'limits', 3, 'all', false);
registerSkills(27, 'equipment', 'devices', 'device-id', 5, 'all', true);
registerSkills(28, 'equipment', 'devices', 'cylinder-colours', 5, [0, 1, 3, 4], false);
registerSkills(29, 'equipment', 'devices', 'device-rules', 4, 'all', false);
registerSkills(30, 'equipment', 'stretchers', 'stretcher-id', 6, 'all', true);
registerSkills(31, 'equipment', 'stretchers', 'before-moving', 6, 'all', false);
registerSkills(32, 'equipment', 'stretchers', 'moving-rules', 4, 'all', false);
registerSkills(33, 'equipment', 'shift', 'shift-findings', 8, 'all', true);
registerSkills(34, 'equipment', 'shift', 'shift-rules', 3, 'all', false);
registerSkills(35, 'equipment', 'hygiene', 'ppe-don', 5, [0], true, ['eyes', 'gloves', 'gown', 'hands', 'mask']);
registerSkills(36, 'equipment', 'hygiene', 'ppe-doff', 6, [0], false, ['eyes', 'gloves', 'gown', 'hands1', 'hands2', 'mask']);
registerSkills(37, 'equipment', 'hygiene', 'hygiene-rules', 5, 'all', false);
registerSkills(38, 'equipment', 'faults', 'fault-order', 5, [0], true, ['find', 'out', 'recheck', 'record', 'tell']);
registerSkills(39, 'equipment', 'faults', 'fault-rules', 4, 'all', false);

export const skillPoint = (exercise,key = null) => itemByExercise.get(exercise)?.get(key);
export const skillLocation = id => skills.get(id);
export const skillPoints = () => [...skills.keys()];
