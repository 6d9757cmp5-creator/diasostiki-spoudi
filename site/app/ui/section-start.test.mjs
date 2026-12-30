import test from 'node:test';
import assert from 'node:assert/strict';
import {practiceStart} from './section-start.mjs';

const now = Date.now();
const attempt = type => ({
  type, startedAt:now - 1000, done:false, at:0, answers:[''],
  topics:[{id:type==='saek'?'saek-01-1':'EOP-A-001', section:type, question:'Δείγμα', answer:'Δείγμα'}]
});
const practical = {type:'practical', startedAt:now - 5000, done:false, checked:[], answer:'',
  scenario:{id:'test-1',title:'Δείγμα',focus:'Δείγμα',steps:['Α']}};
const active = {startedAt:now - 5000, total:5, index:0, steps:[{id:'saek-01-1'}]};

function next(route, data) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try {
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem:key=>JSON.stringify(data[key]) ?? null
    }});
    return practiceStart(route);
  } finally {
    if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  }
}

for (const type of ['saek','eoppep','practical']) {
  const route=type==='practical'?'eoppep':type;
  const session=type==='practical'?practical:attempt(type);
  const start=change=>next(route,{['ekab.examsim.'+type+'.v1']:{...session,...change}});
  test(type+' resumes directly with no personal data in the link',()=>{
    assert.equal(start({}).href,'exam-sim.html?type='+type+'&resume=1');
    assert.equal(start({}).label,'Συνέχισε');
  });
  test(type+' ignores expired, future, finished and broken attempts',()=>{
    for (const bad of [{startedAt:now-(type==='practical'?2:3)*36e5},{startedAt:now+3600000},{done:true},
      {type:'unknown'},{scenario:null,topics:[null]},{checked:null,at:-1},{answers:[],answer:null}]) {
      assert.equal(start(bad).label,'Ξεκίνα');
    }
  });
}
test('uses the newer of two running timed EOPPEP exams',()=>{
  const data={'ekab.examsim.practical.v1':practical,'ekab.examsim.eoppep.v1':attempt('eoppep')};
  assert.match(next('eoppep',data).href,/type=eoppep/);
  data['ekab.examsim.eoppep.v1'].startedAt=now-6000;
  assert.match(next('eoppep',data).href,/type=practical/);
});
test('quick SAEK start checks the exact question and preserves setup as fallback',()=>{
  const start=change=>next('saek',{'ekab.saek.exams.v1':{active:{...active,...change}}});
  assert.equal(start({}).href,'saek-exams.html?resume=1');
  for(const bad of [{steps:[null]},{index:1},{total:0},{steps:[{id:'bad'}]},{startedAt:now-12*36e5}]) {
    assert.equal(start(bad).href,'saek-exams.html');
    assert.equal(start(bad).label,'Ξεκίνα');
  }
});

test('quick links start with a question only when there is no attempt',()=>{
  assert.equal(next('saek',{}).href,'saek-exams.html?quick=1');
  assert.equal(next('saek',{'ekab.saek.exams.v1':{history:{},active:null}}).href,'saek-exams.html?quick=1');
  const theory='theory.html?mode=exam&section=practice';
  const saved={ids:['EOP-A-001'],i:0,at:now};
  const link=change=>next('eoppep',{'ekab.eoppep.session.v1':{...saved,...change}}).href;
  assert.equal(next('eoppep',{}).href,theory+'&quick=1');
  assert.equal(link({}),theory+'&resume=1');
  assert.equal(link({at:now-13*36e5}),theory);
  assert.equal(link({ids:[]}),theory);
});

test('skills resumes only a nonempty case path in the current study context',()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  try {
    let path=[0];
    const current=JSON.stringify('context-a');
    const storage={
      getItem:key=>key==='ekab.cases.session.v1'?JSON.stringify({id:'example',revision:1,context:current,path}):null,
      removeItem(){}
    };
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:storage});
    const label=epoch=>next('skills',{'ekab.gs.context.v1':epoch}).label;
    assert.equal(label('context-a'),'Συνέχισε');
    assert.equal(label('context-b'),'Ξεκίνα');
    for (path of [[],[null],[-1],['0'],Array(501).fill(0)]) assert.equal(label('context-a'),'Ξεκίνα');
  } finally {
    if(descriptor)Object.defineProperty(globalThis,'sessionStorage',descriptor);
    else delete globalThis.sessionStorage;
  }
});

test('a practice seminar resumes only in its original study context and course revision', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  try {
    let saved;
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
      getItem:key=>key==='ekab.practice.seminar.v1'?JSON.stringify(saved):null,
      removeItem:key=>{ if(key==='ekab.practice.seminar.v1')saved=null; }
    }});
    const place={id:'pbls',view:'oral',oral:4,unit:0};
    const epoch='ekab.gs.context.v1', reset='ekab.seminar.reset.v1.pbls';
    const current={...place,context:JSON.stringify('here'),reset:JSON.stringify('current')};
    const data={[epoch]:'here',[reset]:'current'};
    saved=current;
    const link=next('seminars',{...data,'ekab.seminar.reset.v1.als':'changed'});
    assert.equal(link.label,'Συνέχισε');
    assert.equal(link.href,'seminar-prep.html?section=practice&mode=oral&step=4#pbls');
    for (const change of [{[epoch]:'changed'}, {[reset]:'changed'}, {[reset]:undefined}]) {
      saved=current;
      const start=next('seminars',{...data,...change});
      assert.equal(start.label,'Ξεκίνα');
      assert.equal(start.href,'seminar-prep.html?section=practice&mode=quiz#bls');
      assert.equal(saved,null);
    }
    saved=place;
    assert.equal(next('seminars',{}).label,'Συνέχισε');
    assert.equal(next('seminars',data).label,'Ξεκίνα');
    for(const bad of [{oral:-1},{oral:12},{oral:'1'},{view:'invalid'},{id:'invalid'}]){
      saved={...place,...bad};
      assert.equal(next('seminars',{}).label,'Ξεκίνα');
    }
  } finally {
    if(descriptor)Object.defineProperty(globalThis,'sessionStorage',descriptor);
    else delete globalThis.sessionStorage;
  }
});
