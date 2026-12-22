import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSaek, splitBatch } from './saek-batch.mjs';

const items = Array.from({length:30}, (_, questionId) => ({questionId}));
test('a short response cannot shift the next group onto another question', async () => {
  const sizes = [];
  const results = await evaluateSaek({evaluateBatch: async group => {
    sizes.push(group.length);
    return group.slice(0,10).map(i => ({ok:true,verdict:'correct',id:i.questionId}));
  }}, items);
  assert.deepEqual(sizes,[12,12,6]);
  assert.equal(results[11],null);
  assert.equal(results[12].id,12);
  assert.deepEqual(splitBatch({items},results).pending.map(i=>i.questionId),[10,11,22,23]);
});
test('completed answers survive a later outage and uncertain is terminal but ungraded', async () => {
  const results = await evaluateSaek({evaluateBatch: async group => {
    if(group[0].questionId)throw Error('offline');
    return group.map((_,i)=>i===1?{ok:false}:{ok:true,verdict:i?'incorrect':'uncertain'});
  }},items);
  const batch=splitBatch({items},results);
  assert.equal(batch.results[0].verdict,'uncertain');
  assert.equal(batch.items.length,11);
  assert.equal(batch.pending.length,19);
  assert.equal(batch.pending[0].questionId,1);
});
