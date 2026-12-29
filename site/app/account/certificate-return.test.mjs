import test from 'node:test';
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
  value='https://example.invalid';
  assert.equal(afterLogin('google'),home);
 } finally {
  if(original)Object.defineProperty(globalThis,'sessionStorage',original);
  else delete globalThis.sessionStorage;
 }
});
