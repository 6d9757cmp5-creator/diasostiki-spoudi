import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('./ai-grading-client.js',import.meta.url),'utf8')
 .replaceAll("import('./appwrite-client.js')",'Promise.resolve({client:globalThis.client})')
 .replaceAll("import('./vendor/appwrite-29.1.0/account.js')",'Promise.resolve({Account:globalThis.Account})');
const input={section:'seminar_case',answer:'Δοκιμή'};
const diagnostic='internal provider error 991';
function setup(status,body,primary=true){
 const calls={fallback:0,events:[]};
 const window={EkabAIConfig:{functionId:'test',workerUrl:primary?'https://example.test.workers.dev/':''},dispatchEvent:e=>calls.events.push(e.type)};
 const client={config:{endpoint:'https://example.test'},call:async()=>{
  calls.fallback++;
  return {status:'completed',responseStatusCode:status,responseBody:body};
 }};
 const fetch=async()=>({ok:status===200,status,json:async()=>JSON.parse(body)});
 runInNewContext(source,{window,client,fetch,URL,document:{},navigator:{onLine:true},
  Account:class{async createJWT(){return {jwt:'test'}}},CustomEvent:class{constructor(type){this.type=type}}});
 return {calls,submit:()=>window.EkabAIGrade.evaluate(input)};
}
for(const primary of [true,false]){
 for(const [status,body,match] of [
  [401,'null',/Συνδέσου/],[403,'<html>',/Συνδέσου/],[402,'',/δωρεάν/],
  [429,'null',/όριο/],[503,'{"code":"all_ai_limits"}',/όριο/],
  [400,'{}',/Έλεγξε/],[200,'null',/δεν βαθμολογήθηκε/],
  [500,JSON.stringify({error:diagnostic}),/δεν βαθμολογήθηκε/],
  [200,'<html>',/δεν βαθμολογήθηκε/]
 ]){
  test('primary='+primary+' '+status+' '+body,async()=>{
   const {submit,calls}=setup(status,body,primary);
   await assert.rejects(submit(),e=>{
    assert.match(e.userMessage,match);
    assert.doesNotMatch(e.message,/internal|TypeError|JSON|991/);
    return true;
   });
   assert.equal(calls.fallback,primary&&[400,401,402,403,429,503].includes(status)?0:1);
   assert.deepEqual(calls.events,status===402?['ekab:subscription-required']:[]);
  });
 }
 test('valid result, primary='+primary,async()=>{
  const {submit,calls}=setup(200,'{"verdict":"partial"}',primary);
  assert.equal((await submit()).verdict,'partial');
  assert.equal(calls.fallback,primary?0:1);
 });
}
