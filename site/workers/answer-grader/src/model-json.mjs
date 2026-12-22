// Accept only a complete JSON object, optionally wrapped in one Markdown JSON fence.
// Never guess or repair truncated responses; the caller retains its grading validation and provider fallback.
export function parseModelJson(content) {
  let parsed = content;
  if (typeof content === 'string') {
    const text = content.trim();
    const fenced = /^```(?:json)?[\t ]*\r?\n([\s\S]*?)\r?\n```$/i.exec(text);
    parsed = JSON.parse(fenced ? fenced[1] : text);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SyntaxError('Expected JSON object');
  }
  return parsed;
}
