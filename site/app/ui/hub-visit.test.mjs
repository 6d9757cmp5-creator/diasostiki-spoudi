import test from 'node:test';
import assert from 'node:assert/strict';
import {validView,hubVisit} from './hub-visit.mjs';
import {changeStudyContext} from '../study/standard-attempt.mjs';

const kinds=['Εικόνες','Βίντεο'];
const row={query:'δοκιμή',kind:'Εικόνες',limit:40,y:640,href:'https://example.test/test',top:230,at:1};
test('expiry and malformed views never repopulate the list',()=>{
 assert.ok(validView(row,kinds,100));
 assert.equal(validView(row,kinds,1+12*36e5),false);
 for(const change of [{at:101},{limit:21},{limit:10000},{kind:'other'},{query:3},{top:NaN},{href:null}])
  assert.equal(validView({...row,...change},kinds,100),false);
});
function mockStorage(){
 return {getItem(k){return this[k]??null},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}};
}
test('search stays in this tab, separated across visits, and is cleared by account changes',t=>{
 const original=globalThis.performance;
 const fake={state:{other:1},replaceState(state){this.state=state}};
 Object.assign(globalThis,{history:fake,location:{pathname:'/library.html'},localStorage:mockStorage(),sessionStorage:mockStorage(),window:new EventTarget()});
 t.after(()=>{
  for(const key of ['history','location','localStorage','sessionStorage','window'])delete globalThis[key];
  globalThis.performance=original;
 });
 let type='navigate';
 globalThis.performance={getEntriesByType:()=>[{type}]};
 hubVisit(kinds).save(row);
 const first=fake.state;
 assert.equal(first.other,1);
 assert.ok(!JSON.stringify(first).includes(row.query));
 assert.ok(!JSON.stringify(localStorage).includes(row.query));
 fake.state=null;
 assert.equal(hubVisit(kinds).saved,null);
 fake.state=first;
 type='back_forward';
 assert.equal(hubVisit(kinds).saved.query,row.query);
 changeStudyContext();
 assert.equal(hubVisit(kinds).saved,null);
 assert.ok(!JSON.stringify(sessionStorage).includes(row.query));
});

test('gallery restores only whole batches without changing the library page size',()=>{
  assert.equal(validView({...row,limit:48},kinds,100,24),true);
  assert.equal(validView({...row,limit:48},kinds,100),false);
  assert.equal(validView(row,kinds,100,24),false);
  assert.equal(validView({...row,limit:0},kinds,100,24),false);
});
