import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hubMatches } from '../ui/hub-list.mjs?v=9';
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

test('urgent index preserves one link for every seminar track',async()=>{
  globalThis.window = {};
  try {
    await import('../../tools/seminars/seminar-tracks.js');
    const tracks = globalThis.window.EkabSeminarTracks;
    const hrefs = urgentItems().map(item=>item.href).filter(href=>href.startsWith('algorithms.html#'));
    assert.deepEqual(hrefs.sort(),tracks.map(t=>'algorithms.html#'+t.id).sort());
  } finally {
    delete globalThis.window;
  }
});

test('scenario and study focus are searchable under the correct filter',()=>{
  const items=urgentItems();
  for(const t of TOPICS){
    const row=items.find(r=>r.name===t.name);
    for(const q of [t.scenario,t.focus]){
      assert.ok(hubMatches(items,[],row.kind,q).includes(row),t.id);
    }
  }
  for(const [text,topic] of [['τροχαιο','trauma'],['αλλαγή ομιλίας','stroke'],['μειωμένη ανταπόκριση','consciousness']]){
    const results=hubMatches(items,[],'',text);
    assert.ok(results.some(row=>row.href.endsWith('topic='+topic)));
    assert.equal(hubMatches(items,[],'Αλγόριθμοι ERC 2025',text).length,0);
  }
});
