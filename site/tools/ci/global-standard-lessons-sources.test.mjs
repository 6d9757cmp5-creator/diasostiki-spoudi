import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Lesson-by-lesson source check of the global standard (theory T, protocol steps S, red flags R, quiz Q).
   Lessons enter the registry one at a time; each one must then be covered completely. */
const data = JSON.parse(readFileSync(new URL('../../global-standard/global-standard.json', import.meta.url), 'utf8'));
const reg = JSON.parse(readFileSync(new URL('../../docs/global-standard-lessons-source-check.json', import.meta.url), 'utf8'));
const lessons = new Map(data.levels.flatMap(l => l.lessons.map(x => [x.id, x])));
const STATUS = new Set(['checked', 'partial', 'corrected', 'reviewed']);
const TRUSTED = new Set(['www.ncbi.nlm.nih.gov', 'www.ahrq.gov', 'openstax.org', 'www.msdmanuals.com', 'www.nice.org.uk', 'www.resus.org.uk', 'www.cdc.gov',
  'www.brit-thoracic.org.uk', 'www.ukkidney.org', 'medlineplus.gov', 'www.who.int', 'www.nhs.uk', 'www.erc.edu']);

function unitIds(l) {
  const p = l.protocol || {};
  return [...(l.theory || []).map((_, i) => 'T' + (i + 1)), ...(p.steps || []).map((_, i) => 'S' + (i + 1)),
    ...(p.redFlags || []).map((_, i) => 'R' + (i + 1)), ...(p.pharmacology || []).map((_, i) => 'P' + (i + 1)),
    ...(l.quiz || []).map((_, i) => 'Q' + (i + 1))];
}

test('every checked lesson is covered unit by unit, with trusted verbatim passages', () => {
  assert.ok(Object.keys(reg.lessons).length > 0);
  for (const [id, entry] of Object.entries(reg.lessons)) {
    const l = lessons.get(id); assert.ok(l, `${id} is not a lesson`);
    assert.deepEqual(entry.units.map(u => u.id), unitIds(l), `${id}: registry units must match the lesson exactly`);
    for (const u of entry.units) {
      assert.ok(STATUS.has(u.status), `${id}/${u.id}: unknown status`);
      if (u.status === 'checked' || u.status === 'partial') assert.ok(u.evidence.length || u.note, `${id}/${u.id}: no evidence`);
      if (u.status === 'reviewed' || u.status === 'corrected') assert.ok(u.evidence.length || u.note || u.status === 'reviewed', `${id}/${u.id}: say why`);
      for (const e of u.evidence) {
        assert.ok(TRUSTED.has(new URL(e.url).host), `${id}/${u.id}: untrusted host ${e.url}`);
        assert.ok(e.section && e.quote && e.quote.length >= 20, `${id}/${u.id}: passage missing`);
      }
    }
  }
});

test('corrections found by the lesson check stay corrected', () => {
  const t = JSON.stringify(data);
  for (const [bad, why] of [
    ['πνευμοθώρακα ή κύηση με εμβρυϊκή δυσχέρεια', 'L1-01: no routine O2 for pneumothorax without hypoxaemia (MSD), none for fetal distress (NICE NG229)'],
    ['διπλασιάζει τη θνητότητα στην κρανιοεγκεφαλική', 'L1-01: unsourced mortality claim'],
    ['MAP ~60–160 mmHg', 'L1-01: contradictory autoregulation range'],
    ['10–12 εμφυσήσεις/λεπτό', 'L1-01: RCUK 2025 states 10 per minute'],
    ['ή κυανιούχα: το παλμικό οξύμετρο δείχνει ψευδώς', 'L1-01: the oximeter error applies to CO, not cyanide'],
    ['36–38 μόρια ATP', 'L1-02: OpenStax review states a net 36 ATPs for aerobic respiration'],
    ['~30–36 μόρια ATP', 'L1-02: the aerobic yield was normalized to the cited OpenStax value'],
    ['SI ≥ 1.0 (ή Modified SI για ηλικιωμένους', 'L1-02: unsupported universal Shock Index cut-offs removed'],
    ['TXA 1 g IV εντός ≤3 ωρών', 'L1-02: treatment dose and timing removed without a reachable open source'],
    ['(Α6)', 'L1-02: cervical level corrected to C6'],
    ['Φυσιολογικό < 0,7· τιμή > 0,9', 'L1-02: unsupported Shock Index thresholds removed'],
    ['τιμές > 4 mmol/L συνδέονται με υψηλή θνητότητα', 'L1-02: unsupported lactate mortality claim removed'],
    ['σε pH < 7.15 μειώνεται απότομα η ευαισθησία', 'L1-03: unsupported severe-acidemia mechanism removed'],
    ['EtCO2 ~35–40 στην ανακοπή/ΚΕΚ', 'L1-03: no universal EtCO2 target across CPR and TBI'],
    ['υψηλή συχνότητα 20–28/min', 'L1-03: unsafe universal post-intubation ventilation rate removed'],
    ['θανατηφόρα επίπεδα (<6.9)', 'L1-03: unsupported absolute pH claim removed'],
    ['αδρανοποιεί τις κατεχολαμίνες', 'L1-03: unsupported compatibility claim removed'],
    ['καθιζάνει με Ασβέστιο & Κατεχολαμίνες', 'L1-03: unsupported compatibility claim removed from pharmacology route'],
    ['Στόχος φυσιολογικού EtCO2 ~35–40 mmHg στη διασωληνωμένη κρανιοεγκεφαλική κάκωση.', 'L1-03: TBI target aligned to MSD PaCO2 38–42'],
    ['ο προφυλακτικός υπεραερισμός απαγορεύεται', 'L1-03: wording aligned to MSD: not recommended, with limited rescue use'],
    ['στόχος EtCO2 ~35–40', 'L1-03: TBI target aligned to MSD PaCO2 38–42'],
    ['μετατόπιση έως 35% του ενδαγγειακού όγκου', 'L1-04: unsupported fixed capillary-leak percentage removed'],
    ['έως 72 ώρες', 'L1-04: unsupported universal biphasic-observation window removed'],
    ['ρίχνει το K+ κατά ~0.5–1.0', 'L1-04: unsupported fixed potassium drop removed'],
    ['Ασβέστιο 10% (10–30 mL IV σε 2–5 min', 'L1-04: calcium dose aligned to RCUK/UKKA guidance'],
    ['EpiPen 0,3 mg', 'L1-04: local scope claim and brand-specific instruction removed'],
    ['IO = IV (ίδιες δόσεις, ισοδύναμη φαρμακοκινητική)', 'L1-05: universal IO/IV equivalence removed; route follows current protocol'],
    ['loading dose = Vd × επιθυμητή συγκέντρωση', 'L1-05: unsupported loading-dose formula removed'],
    ['~99%', 'L1-05: unsupported universal protein-binding percentage removed'],
    ['RRR 50% αλλά ARR 1%', 'L1-06: unsupported fixed evidence claim removed'],
    ['LR+ > 10 ή LR− < 0,1', 'L1-06: unsupported universal likelihood-ratio threshold removed'],
    ['CRASH-2/CRASH-3', 'L1-06: unsupported trial-specific claims removed from the lesson'],
    ['BE-FAST ανιχνεύει ~95%', 'L2-01: unsupported screening accuracy claim removed'],
    ['Διαφορά SBP >20 mmHg', 'L2-01: unsupported universal blood-pressure threshold removed'],
    ['Επινεφρίνη IM / BVM / RSI', 'L2-01: unsafe universal intervention wording removed'],
  ]) assert.ok(!t.includes(bad), why);
});
