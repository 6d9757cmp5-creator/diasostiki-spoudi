import test from 'node:test';
import assert from 'node:assert/strict';
import { EOPPEP_ECG } from '../../atla/practice/ecg-links.mjs?v=2';
import { fromQuestion, questionRoute } from './ecg-question-return.mjs';

const base = 'https://study.invalid/lessons/';

test('each catalogue link returns to the actual question and the selected example only', () => {
  let total = 0;
  for (const [id, items] of Object.entries(EOPPEP_ECG)) {
    items.forEach((item, index) => {
      const target = base + item.href;
      const href = base + 'theory.html?question=' + id;
      const route = questionRoute(id, target, base + 'theory.html?question=EOP-A-001&view=catalog');
      assert.deepEqual(route, { href, index });
      assert.equal(fromQuestion(href, target).href, href);
      assert.match(fromQuestion(href, target).label, /^Ερώτηση [ΑΒ][0-9]+$/);
      total++;
    });
  }
  assert.equal(total, 18);
});

test('direct, unrelated, malformed and cross-origin referrals keep the default Back action', () => {
  const target = base + 'mentor-ecg.html?example=stemi-anterior#ecg-monitor-training';
  for (const ref of ['', 'bad', base + 'theory.html', base + 'theory.html?question=EOP-A-072',
    base + 'theory.html?question=constructor', base + 'theory.html?question=EOP-A-071&extra=1',
    'https://external.invalid/lessons/theory.html?question=EOP-A-071',
    base + 'saek-course-10.html#lesson-7']) assert.equal(fromQuestion(ref, target), null);
  assert.equal(questionRoute('EOP-A-071', 'https://external.invalid/mentor-ecg.html?example=stemi-anterior#ecg-monitor-training', base), null);
});
