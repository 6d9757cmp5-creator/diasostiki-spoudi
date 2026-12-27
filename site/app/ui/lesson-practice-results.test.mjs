import test from 'node:test';
import assert from 'node:assert/strict';
import {goalFor,nextScore,rememberedScore,resultKey,validScore,PREFIX} from './lesson-practice-results.mjs';
import {SAEK_LABS} from '../../atla/practice/lab-links.mjs';
import {SAEK_ECG} from '../../atla/practice/ecg-links.mjs';

const origin = href => {
  const url = new URL(href,'https://study.invalid/');
  return {tool:url.pathname.slice(1), goal:goalFor(url)};
};

test('each graded lesson destination accepts only its own practice checks', () => {
  const keys = new Set();
  for (const [chapter,links] of [...Object.entries(SAEK_LABS),...Object.entries(SAEK_ECG)]) {
    for (const {href} of links) {
      const row = origin(href);
      if (!/^(mentor-|farmaka)/.test(href) || href.includes('?example=')) {
        assert.equal(row.goal,null,href);
        continue;
      }
      assert.ok(row.goal,href);
      const key = resultKey(...chapter.split('#'),row.tool,row.goal);
      assert.equal(keys.has(key),false,key);
      keys.add(key);
      const goal = row.goal === 'all' ? (row.tool==='mentor-handover.html'?'capture':'pulse') : row.goal;
      assert.deepEqual(nextScore(row,undefined,{tool:row.tool,goal,points:[1,2]}),[1,2]);
      assert.equal(nextScore(row,undefined,{tool:row.tool,goal:'unknown',points:[1,2]}),undefined);
    }
  }
  assert.ok(keys.size>=56);
});

test('wrong goals, stale cumulative totals and incomplete visits cannot inflate a chapter result', () => {
  for (const [href,other] of [
    ['mentor-vitals.html?topic=bp','pulse'],['mentor-handover.html?topic=dispatch','capture'],
    ['mentor-equipment.html','shift'],['mentor-auscultation.html','heart'],
    ['mentor-ecg.html#ecg-monitor-training','qrs'],['mentor-ecg.html#ecg-practice','rhythm'],
    ['farmaka.html?question=ph-02#quiz','ph-03']
  ]) {
    const row=origin(href);
    const previous=[1,3], action={...row,correct:10,total:12,points:[2,4]};
    assert.deepEqual(nextScore(row,previous,action),[3,7]);
    for (const change of [{tool:'other.html'},{goal:other},{points:undefined},{points:[3,2]},
      {points:[-1,2]},{points:[1.5,2]},{points:[0,0]},{points:['1',1]},{points:[1,10001]}]) {
      assert.equal(nextScore(row,previous,{...action,...change}),previous);
    }
    assert.equal(nextScore(row,previous,{...row,reset:true}),undefined);
  }
  const rhythm=origin('mentor-ecg.html#ecg-monitor-training');
  assert.deepEqual(nextScore(rhythm,[1,1],{...rhythm,goal:'qrs',reset:true}),[1,1]);
  for(const href of ['farmaka.html#drug-one','farmaka.html?question=ph-99#quiz','mentor-ecg.html?example=stemi-anterior#ecg-monitor-training','mentor-vitals.html?topic=bad']) {
    assert.equal(origin(href).goal,null);
  }
});

test('keep only the two counts and anonymous context, separately for chapters sharing a lab', () => {
  const entries = new Map();
  const storage = {getItem:key=>entries.get(key)??null,setItem:(key,v)=>entries.set(key,v)};
  const key = chapter=>resultKey('saek-course-19.html',chapter,'mentor-vitals.html','trend');
  const read = (chapter, epoch, visit)=>rememberedScore(storage,key(chapter),epoch,visit);
  const a = {score:[0,2],context:null,notes:'ignored',answers:['ignored']};
  assert.ok(key('lesson-2').startsWith(PREFIX));
  assert.deepEqual(read('lesson-2',null,a),{score:[0,2],saved:true});
  assert.equal(read('lesson-8',null),null);
  assert.equal(read('lesson-2','changed',a),null);
  assert.equal(read('lesson-2',undefined,a),null);
  assert.deepEqual(JSON.parse(entries.get(key('lesson-2'))),{context:null,score:[0,2]});
  assert.deepEqual(read('lesson-2',null,{...a,score:[2,2]}).score,[2,2]);
  assert.deepEqual(read('lesson-2',null).score,[2,2]);
  entries.set(key('lesson-2'),'{');
  assert.equal(read('lesson-2',null),null);
  assert.equal(validScore([1,1,'extra']),false);
  assert.deepEqual(rememberedScore({setItem(){throw Error('quota')}},key('lesson-2'),null,a),{score:[0,2],saved:false});
});
