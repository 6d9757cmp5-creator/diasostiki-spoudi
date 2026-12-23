import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('./farmaka-round.js',import.meta.url),'utf8');
const bank=Array.from({length:12},(_,i)=>({id:'item-'+i,kind:'single',options:['a','b'],correct:i%2}));
function page(type='reload',data=new Map()){
 const window=new EventTarget();
 const values=new Map();
 const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
 runInNewContext(script,{window,Event,localStorage:storage(values),sessionStorage:storage(data),performance:{getEntriesByType:()=>[{type}]}});
 return {api:window.EkabPharmaRound,window,data,values};
}
test('reload restores the original five in order and recomputes the score',()=>{
 const {api}=page();
 const five=bank.slice(2,7).reverse();
 api.save('cases',five,1,[0,1],'single',true);
 const row=api.restore('cases',bank);
 assert.equal(row.score,2);
 assert.equal(row.order[1].id,five[1].id);
 assert.equal(row.open,true);
 assert.equal(api.restore('cases',bank.slice(0,4)),null);
});
test('rejects invalid IDs, option, mode, age, context and position',()=>{
 const {api,data}=page();
 const key='ekab.pharma.round.v1.cases';
 for(const change of [{at:0},{at:Date.now()+60000},{mode:'combo'},{index:3},{answers:[22]},{ids:Array(5).fill(bank[0].id)},{context:'other'}]){
  api.save('cases',bank.slice(0,5),0,[0],'single',true);
  data.set(key,JSON.stringify({...JSON.parse(data.get(key)),...change}));
  assert.equal(api.restore('cases',bank),null);
 }
});
test('an explicit new visit, different order or sign-out cannot resume the old quiz',()=>{
 const {api,window,data}=page();
 api.save('quiz',bank,1,[0]);
 assert.equal(api.restore('quiz',bank).index,1);
 assert.equal(api.restore('quiz',bank.slice().reverse()),null);
 api.save('quiz',bank,1,[0]);
 window.dispatchEvent(new Event('ekab:study-context'));
 assert.equal(data.size,0);
 api.save('quiz',bank,1,[0]);
 assert.equal(page('navigate',data).api.restore('quiz',bank),null);
 assert.equal(data.size,0);
});
