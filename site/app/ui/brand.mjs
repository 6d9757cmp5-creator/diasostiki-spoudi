/** Single source of truth for active product identity.
 *
 * Legacy storage keys, public paths, worker names and educational references are
 * intentionally not part of this identity and must remain compatible.
 */
export const BRAND = Object.freeze({
  name: 'Διασωστική Σπουδή',
  latinName: 'Diasostiki Spoudi',
  internationalName: 'Prehospital Studies',
  internationalSubtitle: 'Emergency Medical Services Education',
  greekShortName: 'ΔΣ',
  internationalShortName: 'DS',
  slogan: 'Η γνώση γίνεται ετοιμότητα',
  description: 'Η Διασωστική Σπουδή είναι μια ανεξάρτητη ψηφιακή εκπαιδευτική πλατφόρμα προνοσοκομειακής φροντίδας, σχεδιασμένη για διασώστες, σπουδαστές της ΣΑΕΚ ΕΚΑΒ και επαγγελματίες επείγουσας φροντίδας. Μελέτη, εξάσκηση, προσομοιώσεις και εκπαιδευτικά εργαλεία σε ένα ενιαίο ψηφιακό περιβάλλον.',
  independence: 'Η Διασωστική Σπουδή αποτελεί ανεξάρτητη εκπαιδευτική πρωτοβουλία και δεν αποτελεί επίσημη εφαρμογή του ΕΚΑΒ.',
  contactEmail: null,
  supportEmail: null,
  requestedContactEmail: 'info [at] diasostiki.gr',
  requestedSupportEmail: 'support [at] diasostiki.gr',
  socialHandle: '@diasostiki',
  requestedDomains: Object.freeze(['https://diasostiki.gr/', 'https://diasostikispoudi.gr/']),
  contactStatus: 'pending-domain-and-mail-verification',
  legacyName: '\u0395\u039a\u0391\u0392 \u03a3\u03c0\u03bf\u03c5\u03b4\u03ae',
  legacySite: 'https://6d9757cmp5-creator.github.io/diasostiki-spoudi/',
  site: 'https://6d9757cmp5-creator.github.io/diasostiki-spoudi/'
});

/** Update only active product surfaces. Medical/educational content is not searched or rewritten. */
export function applyBranding(doc = globalThis.document) {
  if (!doc) return;
  const exact = new Map([
    [BRAND.legacyName, BRAND.name],
    ['Diasostiki Spoudi', BRAND.latinName]
  ]);
  const selectors = [
    '[data-brand-name]', '[data-brand-short]', '[data-brand-slogan]',
    '.b-brand span', '.ekab-appbar-brand span:not(.ekab-appbar-logo)',
    '.brand h1', '.preview-brand', '[data-community-brand]'
  ];
  for (const el of doc.querySelectorAll(selectors.join(','))) {
    if (el.dataset.brandShort !== undefined) el.textContent = BRAND.greekShortName;
    else if (el.dataset.brandSlogan !== undefined) el.textContent = BRAND.slogan;
    else if (el.dataset.brandName !== undefined || el.matches('.b-brand span,.ekab-appbar-brand span:not(.ekab-appbar-logo),.brand h1,.preview-brand,[data-community-brand]')) {
      el.textContent = el.textContent.replace(BRAND.legacyName, BRAND.name).replace('Diasostiki Spoudi', BRAND.latinName);
    }
  }
  if (doc.title) doc.title = doc.title.replace(BRAND.legacyName, BRAND.name).replace('Diasostiki Spoudi', BRAND.latinName);
  for (const el of doc.querySelectorAll('meta[property="og:site_name"],meta[name="application-name"],meta[name="apple-mobile-web-app-title"]')) el.content = BRAND.name;
}
