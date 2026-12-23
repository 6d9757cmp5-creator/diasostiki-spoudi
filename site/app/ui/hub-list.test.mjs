import { test } from 'node:test';
import assert from 'node:assert/strict';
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
