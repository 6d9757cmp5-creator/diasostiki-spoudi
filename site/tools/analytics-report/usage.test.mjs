import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateUsage,usageMarkdown} from './usage.mjs';
const r=(...values)=>({rows:[{metricValues:values.map(value=>({value:String(value)}))}]});
test('only aggregate GA4 integers, small cells suppressed',()=>{
  assert.deepEqual(aggregateUsage(r(10,2,12,22)),{activeUsers:10,newUsers:null,sessions:12,screenPageViews:22});
  assert.deepEqual(aggregateUsage(r(2,2,15,20)),{activeUsers:null,newUsers:null,sessions:null,screenPageViews:null});
  assert.equal(aggregateUsage(r('not a number',2,3,4)),null);
  assert.equal(aggregateUsage({...r(10,10,10,10),metadata:{subjectToThresholding:true}}),null);
  assert.match(usageMarkdown(aggregateUsage(r(10,10,10,10))).join('\n'),/DS_USAGE_V1/);
});
