import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { collectFacts, latestRuns } from './architecture-facts.mjs';
import { discoveredRoutes, nodeHealth, gateHealth, gateGrader, liveFacts } from '../../app/ui/architecture-health.mjs';
import { NODES } from '../../app/ui/architecture-graph.mjs';

const repository = fileURLToPath(new URL('../../../', import.meta.url));

test('facts are measured from the code and carry no paths or names', () => {
  const facts = collectFacts(repository);
  // Book excerpts may honestly be zero while they await human review; every other count is positive.
  const mayBeZero = new Set(['approvedPassages', 'pendingPassages']);
  for (const [key, value] of Object.entries(facts.counts)) {
    assert.ok(Number.isInteger(value) && (value > 0 || (mayBeZero.has(key) && value === 0)), key + ' is a count');
  }
  assert.equal(typeof facts.scheduled.sourceScan, 'boolean');
  assert.doesNotMatch(JSON.stringify(facts), /[\\/]|\.m?js|\.json|\.html|@/);
});

test('every live fact points at a node of the graph', () => {
  const ids = new Set(NODES.map(node => node.id));
  const facts = liveFacts({ checkedAt: '2026-12-09T00:00:00Z', facts: collectFacts(repository) });
  for (const id of Object.keys(facts.nodes)) assert.ok(ids.has(id), id);
});

test('book excerpts switch the node on only when one is approved', () => {
  const node = counts => liveFacts({ checkedAt: '2026-12-09T00:00:00Z', facts: { counts } }).nodes.retrieval;
  assert.deepEqual(node({ approvedPassages: 0, pendingPassages: 1 }), { status: 'code', metric: '0', sub: 'εγκεκριμένα · 1 σε έλεγχο' });
  assert.deepEqual(node({ approvedPassages: 3, pendingPassages: 0 }), { status: 'active', metric: '3', sub: 'εγκεκριμένα, σε χρήση' });
});

test('routes, grading and gates become one state per node', () => {
  const report = { results: [
    { node: 'saek', state: 'ok' }, { node: 'saek', state: 'error' }, { node: 'pharma', state: 'ok' },
  ] };
  const rows = [{ label: 'ΣΑΕΚ', state: 'Λειτουργεί' }, { label: 'Σεμινάρια', state: 'Η δοκιμή απέτυχε' }];
  const health = nodeHealth(report, rows);
  assert.equal(health.saek.state, 'error');
  assert.equal(health.pharma.state, 'ok');
  assert.equal(health.grader.state, 'error');
  assert.match(health.grader.text, /Σεμινάρια/);
  assert.equal(health.sync.state, 'unknown');

  const snapshot = { gates: {
    siteChecks: { conclusion: 'success', at: '2026-12-09T10:00:00Z' },
    hygiene: { conclusion: 'failure', at: '2026-12-09T10:00:00Z' },
    graderDeploy: { conclusion: 'failure', at: '2026-12-09T10:00:00Z' },
  } };
  const gates = gateHealth(snapshot);
  assert.equal(gates['site-checks'].state, 'ok');
  assert.equal(gates['browser-tests'].state, 'ok');
  assert.equal(gates.hygiene.state, 'error');
  assert.equal(gateGrader(snapshot, health.grader).state, 'error');
  assert.equal(gateGrader({ gates: {} }, health.grader), null);
});

test('gate results are read from the workflow runs', async () => {
  const request = async url => ({
    ok: true,
    json: async () => ({ workflow_runs: [{ conclusion: url.includes('hygiene') ? 'failure' : 'success', updated_at: '2026-12-09T10:00:00Z' }] }),
  });
  const gates = await latestRuns('owner/repo', '', request);
  assert.equal(gates.siteChecks.conclusion, 'success');
  assert.equal(gates.hygiene.conclusion, 'failure');
});

test('cards explain learning in plain language without displaying formulas', async () => {
  const { cardHTML } = await import('../../app/ui/architecture-3d.mjs');
  for (const node of NODES) {
    assert.equal(node.math, undefined);
    assert.doesNotMatch(cardHTML(node), /Rasch|FSRS|4xx|HIGH|CRITICAL|W3C|<code>|Οι τύποι/);
  }
});

test('public checks use page titles or readable labels without exposing file names', () => {
  const routes = discoveredRoutes('https://example.org/site/', ['/abc.html', '/saek-course-06.html', '/other.html', '/abc.html', '/../outside.html'], {'/abc.html':'Ημερολόγιο'});
  assert.deepEqual(routes.map(row => row[1]), ['Ημερολόγιο', 'Μάθημα ΣΑΕΚ 6', 'Σελίδα 3']);
});

test('missing evidence is neither a success nor an extra failure', async () => {
  const { summaryHTML } = await import('../../app/ui/architecture-3d.mjs');
  const summary = summaryHTML({ core: { state: 'unknown' } });
  assert.doesNotMatch(summary, /a3-h-ok/);
  const health = nodeHealth({ results: ['error', 'unverified', 'ok'].map(state => ({ node: 'core', state })) }, []);
  assert.match(health.core.text, /^1 από 3/);
});
