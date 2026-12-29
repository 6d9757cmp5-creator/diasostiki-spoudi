import {attachNote, roundPoint} from './round-notes.mjs?v=6';
import {watchNoteScope} from './note-return.mjs?v=3';

// A restored simulation can predate an edit. Match both the bank key and the
// published prompt before connecting the same note as in the final review.
export function publishedPrompt(id, text, bank) {
  const entry = bank.get(id);
  if (!entry || !text || entry.question !== text) return null;
  return roundPoint(id);
}

const bindings = new Set();
if (typeof window !== 'undefined') watchNoteScope(() => {
  for (const refresh of bindings) refresh();
});

export function activePrompt(info, prompt, report, signal) {
  if (!info || signal.aborted || !prompt.isConnected || !report.isConnected) return;
  let binding;
  function refresh() {
    binding?.abort();
    binding = new AbortController();
    const question = {...info, subject:'εκφώνησης'};
    void attachNote(question,prompt,report,binding.signal,n => report.before(n)).catch(() => {
      // The report remains usable if personal storage is unavailable.
    });
  }
  signal.addEventListener('abort', () => {
    binding?.abort();
    bindings.delete(refresh);
  }, {once:true});
  bindings.add(refresh);
  refresh();
}
