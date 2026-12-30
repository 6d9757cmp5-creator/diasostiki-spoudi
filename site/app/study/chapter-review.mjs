// R4-31. Add a record only after checking this chapter against its sources.
// Each record has checkedAt (ISO day), topic (medication/resuscitation/general)
// and optionally a one-line change. A related article is never evidence of review.
// Bibliographic cross-check only. Evidence and limits in the repository file saek-source-review.md.
export const reviews = {
  '10:7': { checkedAt: '2026-12-23', topic: 'general', bibliographyOnly: true }
};

// These checks cover one point only and never set the chapter review date.
const adultBls = {
  checkedAt: '2026-12-23', topic: 'resuscitation',
  source: 'https://www.erc.edu/media/wrhj5sye/gl2025-04-bls-e.pdf#page=2'
};
export const changes = {
  '16:7': { ...adultBls, change: 'Διευκρινίστηκε πότε καλούμε βοήθεια στο παράδειγμα με ενήλικο.' },
  '17:2': { ...adultBls, change: 'Η απάντηση εξηγεί τι ελέγχουμε όσο περιμένουμε να απαντήσουν στην κλήση.' },
  '17:8': {
    checkedAt: '2026-12-23', topic: 'resuscitation',
    source: 'https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/first-aid-guidelines',
    label: 'RCUK 2025 · Πνιγμονή ενηλίκου',
    change: 'Η σύνοψη ξεχωρίζει τον αποτελεσματικό βήχα από τον αναποτελεσματικό.'
  },
  '17:9': { ...adultBls, change: 'Διευκρινίστηκαν η σειρά ενεργειών και ο ρόλος της ομάδας μέχρι να φτάσει ο απινιδωτής.' }
};

function day(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().startsWith(value) ? date : null;
}

// ISO calendar dates sort chronologically after validation.
export function latestGuidance(items, now = new Date()) {
  let latest = '';
  for (const item of items) {
    if (item.status !== 'guidance') continue;
    const date = day(item.effectiveAt);
    if (date && date <= now && item.effectiveAt > latest) latest = item.effectiveAt;
  }
  return latest;
}

export function reviewStatus(record, now = new Date(), guidance = '') {
  const checked = day(record?.checkedAt);
  if (!checked || checked > now) return null;
  const months = ['medication', 'resuscitation'].includes(record.topic) ? 6 : 12;
  const next = new Date(checked);
  next.setUTCMonth(next.getUTCMonth() + months, 1);
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0));
  next.setUTCDate(Math.min(last.getUTCDate(), checked.getUTCDate()));
  const update = day(guidance);
  const newer = Boolean(update && update > checked && update <= now);
  return { checked, next, due: newer || next <= now, newer };
}

export function newsLabel(item, status) {
  if (item.status === 'draft') return 'Σχέδιο σε διαβούλευση';
  if (item.status === 'guidance' && status?.newer) return 'Υπάρχει νεότερη οδηγία';
  return 'Σχετική ενημέρωση';
}

// A dated correction keeps its own reminder but cannot clear the chapter queue.
export function chapterReview(record, point, guidance = '', now = new Date()) {
  const checked = reviewStatus(record, now, guidance);
  const status = checked || reviewStatus(point, now, guidance);
  const scope = !status ? 'Χωρίς έλεγχο' : !checked ? 'Μόνο σημείο' :
    record.bibliographyOnly ? 'Μόνο βιβλιογραφία' : 'Κεφάλαιο';
  const comparison = needsComparison(record?.bibliographyOnly ? null : checked, guidance, now);
  return { status, scope, comparison };
}

// No earlier check exists to compare against. Prioritize a first comparison, not a recheck.
export function needsComparison(status, guidance, now = new Date()) {
  const effective = day(guidance);
  return !status && Boolean(effective && effective <= now);
}
