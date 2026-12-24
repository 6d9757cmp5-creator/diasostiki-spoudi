import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync(new URL('./study-resume.js',import.meta.url),'utf8');

function reader() {
  const values=new Map();
  const nodes={catalogReaderNumber:{}, catalogReaderContent:{hidden:false}, qmeta:{}, study:{classList:{contains:()=>false}}};
  const document={readyState:'complete',getElementById:id=>nodes[id]};
  const localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  class MutationObserver {
    constructor(callback){this.callback=callback;}
    observe(node){node.update=this.callback;}
  }
  nodes.catalogReaderNumber.textContent=nodes.qmeta.textContent='';
  runInNewContext(source,{window:{},location:{pathname:'/theory.html'},document,localStorage,MutationObserver});
  return (text,exam=false)=>{
    const node=exam?nodes.qmeta:nodes.catalogReaderNumber;
    node.textContent=text;
    node.update();
    return JSON.parse(values.get('ekab.study.resume.v1')||'null');
  };
}

test('Greek labels and older Latin labels produce canonical question IDs for both banks',()=>{
  const record=reader();
  for(const [letter,group,total] of [['Α','A',105],['Β','B',209],['A','A',105],['B','B',209]]){
    for(let i=1;i<=total;i++){
      const saved=record(`Ομάδα ${letter} · Ερώτηση ${i} / ${total}`);
      assert.equal(saved.question,`EOP-${group}-${String(i).padStart(3,'0')}`);
    }
    assert.equal(record(`Ομάδα ${letter} · Θέμα 1`,true).group,group);
  }
});

test('out-of-range questions leave the previous study destination intact',()=>{
  const record=reader();
  const before=record('Ομάδα Β · Ερώτηση 1 / 209');
  for(const text of ['Ομάδα Α · Ερώτηση 106','Ομάδα Β · Ερώτηση 210','Ομάδα Α · Ερώτηση 0']){
    assert.deepEqual(record(text),before);
  }
});
