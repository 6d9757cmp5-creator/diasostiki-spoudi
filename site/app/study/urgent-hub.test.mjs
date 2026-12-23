import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOPICS } from './protocols-data.mjs';
import { urgentItems } from './urgent-hub.mjs';

test('urgent study opens each topic, not just its category',()=>{
  const items = urgentItems();
  for(const t of TOPICS){
    const row=items.find(i=>i.name===t.name);
    const query=new URL(row.href,'https://example.org/').searchParams;
    assert.equal(query.get('category'),t.category);
    assert.equal(query.get('topic'),t.id);
  }
  assert.equal(new Set(items.map(i=>i.href)).size,items.length);
});

test('urgent readings resolve to their own chapters or the named public source',()=>{
  const rows=urgentItems().filter(i=>i.kind==='Μελέτη');
  assert.equal(rows.length,9);
  for(const item of rows){
    if(item.external){
      assert.equal(item.href,'https://www.who.int/news-room/fact-sheets/detail/drowning');
      continue;
    }
    const [page,chapter]=item.href.split('#');
    const html=readFileSync(new URL('../../pages/source/saek/'+page, import.meta.url),'utf8');
    const text=html.split('id="'+chapter+'"')[1]?.split('id="lesson-')[0];
    assert.ok(text?.toLocaleLowerCase('el').includes(item.name.split(' ')[0].toLocaleLowerCase('el')),item.name);
  }
});
