#!/usr/bin/env node
/** Reject pull request commits whose author or committer email would become public.
 * Input: the JSON array of `gh api repos/:owner/:repo/pulls/:n/commits` on stdin. */
const ALLOWED = [
  /@users\.noreply\.github\.com$/i, // GitHub private address, also for bots such as dependabot
  /^noreply@github\.com$/i,         // commits made in the GitHub web interface
  /^noreply@anthropic\.com$/i,      // co-author address of the coding assistant
  /@privaterelay\.appleid\.com$/i, // Apple private relay address (Sign in with Apple), hides the real email
];

export const allowedEmail = email => ALLOWED.some(re => re.test(String(email || '').trim()));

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
  const bad = exposedEmails(JSON.parse(raw));
  if (bad.length) {
    console.error('Commit με email που θα γινόταν δημόσιο (χρησιμοποίησε το ...@users.noreply.github.com):\n' + bad.join('\n'));
    console.error('Διόρθωση: git config --global user.email "<id>+<όνομα>@users.noreply.github.com" και νέο commit.');
    process.exit(1);
  }
  console.log('OK · όλα τα commit χρησιμοποιούν ιδιωτικό email');
}
