import { test } from 'node:test';
import assert from 'node:assert/strict';
import { libraryLoader } from '../study/library-hub.mjs';
import { hubMatches } from './hub-list.mjs';

const menu=[{name:'Εικόνες κεφαλαίων',kind:'Εικόνες'}];
const image={name:'Καρδιακός κύκλος',kind:'Εικόνες',caption:'Αριστερή κοιλία'};
const reference={name:'Βιβλίο',kind:'Βιβλιογραφία'};
const page={name:'Σελ. 3',kind:'PDF',matches:q=>q==='κυκλοσ'};
const search=(kind,text='')=>hubMatches(menu,[image,reference,page],kind,text);

test('browse a category without enumerating PDF pages or expanding the main menu',()=>{
 assert.deepEqual(search(''),menu);
 assert.deepEqual(search('Εικόνες'),[...menu,image]);
 assert.deepEqual(search('Βιβλιογραφία'),[reference]);
 assert.deepEqual(search('PDF'),[]);
 assert.deepEqual(search('PDF','Κύκλος'),[page]);
});
test('all words must match one entry regardless of order, stress or sigma',()=>{
 assert.deepEqual(search('',' κοιλια   ΚΥΚΛΟΣ καρδιακοσ '),[image]);
 assert.deepEqual(search('Εικόνες','ΚΥΚΛΟΣ βιβλίο'),[]);
 assert.deepEqual(search('Βιβλιογραφία','κοιλία'),[]);
});

test('retry preserves loaded library sources and recovers both handbook lists',async()=>{
  const calls={};
  const source=name=>async()=>{
    calls[name]=(calls[name]||0)+1;
    if(name==='handbook'&&calls[name]===1)throw Error('offline');
    return [name];
  };
  const load=libraryLoader({
    images:source('images'),videos:source('videos'),handbook:source('handbook'),
    bibliography:source('bibliography'),publicPdfs:source('publicPdfs'),
    handbookText:async chapters=>[(await chapters)[0]+'Text']
  });
  const first=await load();
  assert.deepEqual(first.missing,['Εγχειρίδιο','Βιβλιογραφία']);
  assert.deepEqual(first.items,['images','videos','bibliography','publicPdfs']);
  const next=await load('',true,true);
  assert.equal(next.partial,false);
  assert.deepEqual(next.items,['images','videos','handbook','bibliography','publicPdfs','handbookText']);
  assert.deepEqual(calls,{images:1,videos:1,handbook:2,bibliography:1,publicPdfs:1});
});

test('library filters fetch just the necessary indexes and reuse pending work',async()=>{
 const calls=[];
 const sources={};
 for(const name of ['images','videos','handbook','bibliography','publicPdfs','handbookText']){
  sources[name]=async chapters=>{calls.push(name);if(chapters)await chapters;return [name]};
 }
 const load=libraryLoader(sources);
 await load('PDF',false);
 assert.deepEqual(calls,[]);
 await Promise.all([load('Εικόνες',false),load('Εικόνες',true)]);
 assert.deepEqual(calls,['images']);
 await load('Βιβλιογραφία',false);
 assert.deepEqual(calls,['images','bibliography']);
 await load('Βιβλιογραφία',true);
 assert.deepEqual(calls,['images','bibliography','handbookText','handbook']);
 await load('Εγχειρίδιο',true);
 await load('PDF',true);
 await load('');
 assert.deepEqual(calls,['images','bibliography','handbookText','handbook','publicPdfs','videos']);
});
