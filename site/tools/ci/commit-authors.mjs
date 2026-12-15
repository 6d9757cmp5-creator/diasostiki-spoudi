#!/usr/bin/env node
/** Only the owner appears as a contributor: every pull request commit must be authored by the
 * owner's account and carry no co-author line, since GitHub lists both on the repository page.
 * Input: the JSON array of `gh api repos/:owner/:repo/pulls/:n/commits` on stdin. */
export const OWNER = '6d9757cmp5-creator';
const OWNER_EMAIL = /^(\d+\+)?6d9757cmp5-creator@users\.noreply\.github\.com$/i;
const CO_AUTHOR = /^\s*co-authored-by\s*:/im;

export function foreignCommits(commits, owner = OWNER) {
  const bad = [];
  for (const c of commits) {
    const sha = String(c?.sha || '').slice(0, 8);
    const login = c?.author?.login;
    const email = String(c?.commit?.author?.email || '').trim();
    if (login !== owner && !OWNER_EMAIL.test(email)) bad.push(`${sha} συντάκτης: ${login || c?.commit?.author?.name || '(άγνωστος)'}`);
    if (CO_AUTHOR.test(String(c?.commit?.message || ''))) bad.push(`${sha} έχει γραμμή Co-authored-by`);
  }
  return bad;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const bad = foreignCommits(JSON.parse(raw));
  if (bad.length) {
    console.error('Στο αποθετήριο εμφανίζεται μόνο ο ιδιοκτήτης ως contributor:\n' + bad.join('\n'));
    console.error('Διόρθωση: commit με τον λογαριασμό του ιδιοκτήτη και χωρίς γραμμή Co-authored-by, σε νέο κλάδο.');
    process.exit(1);
  }
  console.log('OK · όλα τα commit είναι του ιδιοκτήτη, χωρίς συν-συγγραφείς');
}
