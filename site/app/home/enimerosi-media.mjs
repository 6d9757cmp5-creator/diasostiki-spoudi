import { newsSource as sourceDisclosure } from './enimerosi-display.mjs?v=1';

// A publisher match alone cannot attest to the subject or the right to reuse a photo.
// Bind the review to the article and the exact asset recorded in the feed.
// Display the publisher's unmodified original. Never fall back to a cropped copy.
const protection = 'https://civilprotection.gov.gr';
const photos = new Map([
  ['ps-neos-archigos-2026', {
    article: protection + '/en/deltia-tupou/neos-arhigos-toy-pyrosbestikoy-somatos-o-antistratigos-athanasios-mpalafas-me-omofoni-apofasi-toy',
    recorded: 'content/enimerosi/images/ps-neos-archigos-2026.jpg',
    url: protection + '/sites/default/files/2026-12/arxhgos_0.jpg',
    alt: 'Ο νέος αρχηγός με στολή μπροστά στο έμβλημα του Πυροσβεστικού Σώματος.',
    caption: 'Ο Αντιστράτηγος Αθανάσιος Μπαλάφας. Φωτογραφία του Υπουργείου Κλιματικής Κρίσης και Πολιτικής Προστασίας.',
    terms: protection + '/oroi-xrisis',
    license: 'CC BY-NC-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
  }]
]);

export function cardPhoto({ id, source, image }) {
  const photo = photos.get(id);
  if (!photo || photo.article !== source?.url || photo.recorded !== image?.url) return null;
  return image.alt?.trim() && image.caption?.trim() ? photo : null;
}

export function readerDiagram({ id, image }) {
  if (image?.url !== 'content/enimerosi/images/' + id + '.png') return null;
  const ownChart = image.caption.startsWith('Διάγραμμα Διασωστικής Σπουδής') ||
    (id === 'ecdc-ilara-oktovrios-2026' && image.caption.includes('Διάγραμμα: Διασωστική Σπουδή'));
  return ownChart ? image : null;
}

export function newsSource(post, doc = document) {
  const details = sourceDisclosure(post, doc);
  const photo = cardPhoto(post);
  if (photo) {
    const credit = doc.createElement('p');
    for (const [label, url] of [['Πρωτότυπη φωτογραφία', photo.url], ['Όροι χρήσης', photo.terms], [photo.license, photo.licenseUrl]]) {
      const link = doc.createElement('a');
      link.textContent = label;
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (credit.childElementCount) credit.append(' · ');
      credit.append(link);
    }
    details.querySelector('.compact-sources-body').append(credit);
  }
  return details;
}

// Keep disputed pairs out even if a future display rule changes.
const unconfirmedImages = new Map([
  ['ekab-era-oloklirosi-2026', 'https://www.ekab.gr/files/2026/11/1.jpg'],
  ['ekab-erasmus-era-2026', 'https://www.ekab.gr/files/2026/11/3.jpg'],
  ['ifrc-mali-ekklisi-2026', 'content/enimerosi/images/ifrc-mali-ekklisi-2026.jpg']
]);

// The original alternatives were cut at 160 characters. Leave revised files and descriptions alone.
export function diagramDescription({ id, image }) {
  const { url, alt } = image;
  if (url !== 'content/enimerosi/images/' + id + '.png' || alt.length !== 160) return alt;
  if (id === 'who-score-2026' && alt.endsWith('Καταγραφή 202')) {
    return 'SCORE ΠΟΥ, 145 χώρες. Καταγραφή 54% το 2020 και 74% το 2025. Βιώσιμη αξιοποίηση δεδομένων 5%, πλήρη ηλεκτρονικά αρχεία 23%.';
  }
  if (id === 'ec-talzenna-prostatis-2026' && alt.endsWith('Χωρίς εξέλιξη στα 4 έτη ')) {
    return 'TALAPRO-3, 599 ασθενείς. Χωρίς εξέλιξη στα 4 έτη, 69% με Talzenna και 47% στην ομάδα σύγκρισης. Απόφαση C(2026) 9334 στις 9/12/2026.';
  }
  return alt;
}

export function createNewsFigure(post, doc = globalThis.document) {
  if (!post.image || unconfirmedImages.get(post.id) === post.image.url) return null;
  const figure = doc.createElement('figure');
  figure.className = 'enimerosi-figure';
  const img = doc.createElement('img');
  const caption = doc.createElement('figcaption');
  img.referrerPolicy = 'no-referrer';
  img.alt = diagramDescription(post);
  img.loading = 'lazy'; img.decoding = 'async'; img.width = 1120; img.height = 760;
  caption.textContent = post.image.caption;
  img.addEventListener('error', () => figure.remove(), { once: true });
  figure.append(img, caption);
  img.src = post.image.url;
  return figure;
}
