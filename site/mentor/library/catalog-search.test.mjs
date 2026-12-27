import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assertPublicCatalog,catalogTerms,filterCatalog} from './catalog-search.mjs';
import {hubMatches} from '../../app/ui/hub-list.mjs';

const all=assertPublicCatalog(JSON.parse(readFileSync(new URL('./source-index.json',import.meta.url))));
const cards=all.filter(s=>s.learning_tracks.includes('paramedic')).map(s=>({
  id:s.id,name:s.title,kind:'Βιβλιογραφία',note:s.publisher,caption:catalogTerms(s)
}));
const ids=rows=>rows.map(s=>s.id);
test('catalog and library both recognize abbreviations, editions and mixed search terms',()=>{
  const who=ids(cards).filter(id=>id.startsWith('who-'));
  for(const [query,expected] of [
    ['ERC',['erc-2025']],['2025 erc',['erc-2025']],['ΣΑΕΚ ΕΚΑΒ',['ekab-saek']],
    ['who',who],['ΠΟΥ',who],['BEC WHO',['who-bec']],
    ['WHO 9789240121560',['who-prehospital-pocket-2026']],['abcxyz987',[]]
  ]){
    assert.deepEqual(ids(filterCatalog(all,{query,track:'paramedic'})),expected,query);
    assert.deepEqual(ids(hubMatches([],cards,'Βιβλιογραφία',query)),expected,query);
  }
});
test('all catalog IDs stay searchable within their own filters only',()=>{
  for(const s of all){
    const hits=filterCatalog(all,{query:s.id,track:'paramedic'});
    assert.equal(hits.includes(s),s.learning_tracks.includes('paramedic'));
    const stage=s.extracted_for_review?'identified':'extracted';
    assert.ok(!filterCatalog(all,{query:s.id,stage}).includes(s));
    assert.ok(!catalogTerms({...s,content:'unlisted'}).includes('unlisted'));
  }
});
