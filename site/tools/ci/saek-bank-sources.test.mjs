import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bank = JSON.parse(readFileSync(new URL('../../content/saek/exam-bank.json', import.meta.url), 'utf8'));
const report = JSON.parse(readFileSync(new URL('../../docs/saek-bank-source-check-2026-12-10.json', import.meta.url), 'utf8'));
const items = bank.items;
const checked = items.filter(i => /^checked-\d{4}-\d{2}-\d{2}$/.test(i.sourceCheck || ''));
const TRUSTED_HOSTS = new Set(['openstax.org', 'medlineplus.gov', 'www.resus.org.uk', 'www.cdc.gov', 'archive.cdc.gov', 'www.cdcfoundation.org', 'www.who.int', 'www.nhs.uk', 'www.hse.gov.uk', 'ico.org.uk', 'www.gov.uk', 'csrc.nist.gov', 'www.fda.gov', 'www.hcpc-uk.org', 'psnet.ahrq.gov', 'wtcs.pressbooks.pub']);

test('at least 95% of SAEK bank answers are checked against an open source', () => {
  assert.ok(checked.length / items.length >= 0.95, `only ${checked.length} of ${items.length}`);
});

test('every checked answer names a trusted source page and section', () => {
  for (const i of checked) {
    for (const u of [i.source, i.sourceAlso].filter(Boolean)) {
      const url = new URL(u);
      assert.ok(url.protocol === 'https:' && TRUSTED_HOSTS.has(url.host), `${i.id}: ${u}`);
    }
    assert.ok(i.sourceSection, `${i.id}: no section`);
  }
});

test('the evidence file holds a verbatim passage for every checked answer', () => {
  const byId = new Map(report.items.map(r => [r.id, r]));
  for (const i of checked) {
    const r = byId.get(i.id);
    assert.ok(r && r.status === 'checked' && r.evidence.length, `${i.id}: no evidence`);
    for (const e of r.evidence) assert.ok(e.quote && e.quote.length >= 20 && e.url && e.section, `${i.id}: weak evidence`);
  }
  assert.equal(report.checked, checked.length);
});

test('all SAEK written grading references match the study bank by ID', () => {
  const data = JSON.parse(readFileSync(new URL('../../functions/answer-grader/saek-exam-rubrics.json', import.meta.url), 'utf8'));
  const refs = new Map(data.items.map(row => [row.id, row]));
  assert.equal(refs.size, items.length);
  for(const item of items)assert.equal(refs.get(item.id)?.answer,item.answer,item.id);
  const bls = refs.get('saek-17-9');
  assert.ok(bls.referenceRevision >= 2);
  const page = readFileSync(new URL('../../pages/source/saek/saek-course-17.html', import.meta.url), 'utf8');
  const index = JSON.parse(readFileSync(new URL('../../content/search/saek-semester-d-index.json', import.meta.url), 'utf8'));
  assert.ok(page.split('id="lesson-9"')[1].split('id="lesson-10"')[0].includes(bls.answer));
  assert.ok(index.items.find(row => row.href === bls.href).searchText.includes(bls.answer));
});
