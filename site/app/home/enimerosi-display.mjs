// Apply the same existing editorial corrections in the feed and the search index.
// Preserve the original records and apply corrections only to the matching wording.
export function reviewedSummary(post) {
  if (post.id === 'aha-asa-ich-guideline-2026' && post.text.includes('προτιμάται το πλησιέστερο νοσοκομείο')) {
    return {
      ...post, image: null,
      text: 'Η οδηγία της {source} για την αυτόματη ενδοεγκεφαλική αιμορραγία δίνει έμφαση στην άμεση απεικόνιση και στη συντονισμένη νοσοκομειακή φροντίδα. Για τη μεταφορά εκτός πόλης εξετάζει δίκτυα όπου το κοντινό νοσοκομείο μπορεί να οργανώσει γρήγορη διακομιδή σε άλλο κέντρο.',
      detail: { label: 'Επιλογή προορισμού', value: 'Η απόσταση από μόνη της δεν αρκεί.' }
    };
  }
  if (post.id === 'ilcor-costr-2026' && post.text.includes('ή 10 αναπνοές ανά λεπτό, με όγκο')) {
    return {
      ...post, image: null,
      text: 'Η συναίνεση του {source} για την αναζωογόνηση ενηλίκων διακρίνει δύο περιπτώσεις αερισμού στην ανακοπή. Στους κύκλους των 30 συμπιέσεων αντιστοιχούν 2 εμφυσήσεις. Η πρόταση για 10 αναπνοές ανά λεπτό αφορά τις συνεχείς συμπιέσεις. Στόχος είναι να φαίνεται ο θώρακας να ανυψώνεται.'
    };
  }
  return post;
}

// Keep the publisher in a sentence when it is its subject. Put the citation,
// publication date and external link behind one disclosure at the end.
export function newsSource(post, doc = document) {
  const details = doc.createElement('details');
  details.className = 'compact-sources news-source';
  const summary = doc.createElement('summary');
  summary.textContent = 'Πηγή';
  summary.setAttribute('aria-label', 'Πηγή για «' + post.title + '»');
  const body = doc.createElement('div');
  body.className = 'compact-sources-body';
  const line = doc.createElement('p');
  const date = post.source.date ? ' · ' + post.source.date : '';
  line.textContent = post.source.name + date;
  const link = doc.createElement('a');
  link.href = post.source.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'er-go';
  link.textContent = 'Επίσημη σελίδα';
  body.append(line, link);
  details.append(summary, body);
  return details;
}
