import test from 'node:test';
import assert from 'node:assert/strict';
import {validQuiz} from './lesson-quiz.mjs';
import {clearAttempts} from './standard-attempt.mjs';
const groups=[{count:3,rev:20},{count:2,rev:35}];
const row={at:100,context:'test',panel:'dialog',scroll:800,y:90,answers:[{rev:20,open:true,index:2},{rev:35,open:false,index:-1}]};
test('ungraded checkpoints expire and reject changed questions or choices',()=>{
 assert.ok(validQuiz(row,'test',200,groups));
 assert.equal(validQuiz(row,'other',200,groups),false);
 assert.equal(validQuiz(row,'test',100+12*36e5,groups),false);
 assert.equal(validQuiz(row,'test',200,groups.slice().reverse()),false);
 for(const change of [{at:201},{answers:[]},{scroll:-1},{answers:[{rev:20,open:true,index:3},row.answers[1]]}]){
  assert.equal(validQuiz({...row,...change},'test',200,groups),false);
 }
});
test('account changes clear quiz choices and leave unrelated tab data alone',()=>{
 globalThis.sessionStorage={'ekab.lesson.quiz.v1.saek-course-10.html':'a',keep:'ok',removeItem(k){delete this[k]}};
 try{
  clearAttempts();
  assert.equal(sessionStorage['ekab.lesson.quiz.v1.saek-course-10.html'],undefined);
  assert.equal(sessionStorage.keep,'ok');
 }finally{delete globalThis.sessionStorage}
});
