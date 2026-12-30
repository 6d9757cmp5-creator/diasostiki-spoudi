import test from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { afterLogin, forgetStudyLogin, rememberStudyLogin } from './certificate-return.mjs';

test('certificate return is short-lived, fixed, provider specific and single use', () => {
 let value;
 const original = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
  setItem(k,v) { value=v; }, getItem(){return value;}, removeItem(){value=null;}
 }});
 try {
  const home='./index.html?login=success';
  for (const kind of ['google','telegram']) {
   for (const page of ['certificate','assignment']) {
    rememberStudyLogin(kind,page);
    forgetStudyLogin();
    assert.equal(afterLogin(kind),home);
   }
   rememberStudyLogin(kind);
   assert.equal(afterLogin(kind),'./certificate.html?login=success');
   assert.equal(afterLogin(kind),home);
  }
  rememberStudyLogin('google','assignment');
  assert.equal(afterLogin('google'),'./ergasia.html?login=success');
  rememberStudyLogin('google','https://example.invalid');
  assert.equal(afterLogin('google'),home);
  rememberStudyLogin('telegram');
  assert.equal(afterLogin('google'),home);
  value='google:'+(Date.now()-620000);
  assert.equal(afterLogin('google'),home);
  const root = new URL('../../', import.meta.url);
  for (let n = 1; n <= 20; n++) {
   const course = String(n).padStart(2,'0');
   const file = 'saek-course-' + course + '.html';
   const source = new URL('pages/source/saek/' + file, root);
   const html = readFileSync(existsSync(source) ? source : new URL(file, root),'utf8');
   const chapters = [...html.matchAll(/id="lesson-(\d+)"/g)];
   assert.ok(chapters.length > 0);
   for (const [,lesson] of chapters) {
    for (const provider of ['google','telegram']) {
     rememberStudyLogin(provider,'saek-' + course + '-' + lesson);
     assert.equal(afterLogin(provider),'./' + file + '?login=success#lesson-' + lesson);
     assert.equal(afterLogin(provider),home);
    }
   }
   rememberStudyLogin('telegram','saek-' + course + '-' + (chapters.length + 1));
   assert.equal(afterLogin('telegram'),home);
  }
  rememberStudyLogin('google','saek');
  assert.equal(afterLogin('google'),'./saek.html?login=success');
  for (const invalid of ['saek-00-1','saek-21-1','saek-10-0','saek-10-7?extra','saek-10-7:extra','saek-10-7#fragment']) {
   rememberStudyLogin('google',invalid);
   assert.equal(afterLogin('google'),home);
  }
  value='google:'+(Date.now()-620000)+':saek-10-7';
  assert.equal(afterLogin('google'),home);
  value='https://example.invalid';
  assert.equal(afterLogin('google'),home);
 } finally {
  if(original)Object.defineProperty(globalThis,'sessionStorage',original);
  else delete globalThis.sessionStorage;
 }
});
