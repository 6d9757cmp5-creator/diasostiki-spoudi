#!/usr/bin/env node
/** Reject pull request commits whose metadata does not follow the repository rules.
 * Input: the JSON array of `gh api repos/:owner/:repo/pulls/:n/commits` on stdin. */
const ALLOWED = [
  /@users\.noreply\.github\.com$/i, // GitHub private address, also for bots such as dependabot
  /^noreply@github\.com$/i,         // commits made in the GitHub web interface
  /^noreply@anthropic\.com$/i,      // co-author address of the coding assistant
  /@privaterelay\.appleid\.com$/i, // Apple private relay address (Sign in with Apple), hides the real email
];

export const allowedEmail = email => ALLOWED.some(re => re.test(String(email || '').trim()));

const OWNER = '6d9757cmp5-creator';
const OWNER_EMAIL = /^(\d+\+)?6d9757cmp5-creator@users\.noreply\.github\.com$/i;
const TRAILER = /^\s*co-authored-by\s*:/im;

export function metadataIssues(commits) {
  const bad = [];
  for (const c of commits) {
    const sha = String(c?.sha || '').slice(0, 8);
    if (c?.author?.login !== OWNER && !OWNER_EMAIL.test(String(c?.commit?.author?.email || '').trim())) bad.push(`${sha} author`);
    if (TRAILER.test(String(c?.commit?.message || ''))) bad.push(`${sha} trailer`);
  }
  return bad;
}

export function exposedEmails(commits) {
  const bad = [];
  for (const c of commits) {
    for (const role of ['author', 'committer']) {
      const email = c?.commit?.[role]?.email;
      if (!allowedEmail(email)) bad.push(`${String(c.sha).slice(0, 8)} ${role}: ${email || '(κενό)'}`);
    }
  }
  return bad;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const commits = JSON.parse(raw);
  const meta = metadataIssues(commits);
  if (meta.length) {
    console.error('Commit metadata:\n' + meta.join('\n'));
    process.exit(1);
  }
  const bad = exposedEmails(commits);
  if (bad.length) {
    console.error('Commit με email που θα γινόταν δημόσιο (χρησιμοποίησε το ...@users.noreply.github.com):\n' + bad.join('\n'));
    console.error('Διόρθωση: git config --global user.email "<id>+<όνομα>@users.noreply.github.com" και νέο commit.');
    process.exit(1);
  }
  console.log('OK · όλα τα commit χρησιμοποιούν ιδιωτικό email');
}
