import test from 'node:test';
import assert from 'node:assert/strict';
import {validBookmark} from './task-return.mjs';

const today=Date.UTC(2027,0,1);
const record={visit:'tab-a',context:'study-a',exam:'demo',date:'2027-01-03',
 task:'P18',group:'add',counts:{add:18,review:0,overdue:0},top:140,time:today};

test('a calendar return belongs to one history entry and one study context for 12 hours',()=>{
 assert.ok(validBookmark(record,'tab-a','study-a',today+9000));
 assert.ok(!validBookmark(record,'tab-b','study-a',today));
 assert.ok(!validBookmark(record,'tab-a','study-b',today));
 assert.ok(!validBookmark(record,'tab-a','study-a',today+43200000));
 assert.ok(!validBookmark(record,'tab-a','study-a',today-1));
});

test('missing or malformed bookmarks cannot control the calendar',()=>{
 assert.ok(!validBookmark(null,'tab-a','study-a',today));
 for(const patch of [{date:'other'},{exam:null},{group:'bogus'},{task:null},
  {counts:null},{counts:{...record.counts,review:315}},{top:NaN}]){
  assert.ok(!validBookmark({...record,...patch},'tab-a','study-a',today));
 }
});
