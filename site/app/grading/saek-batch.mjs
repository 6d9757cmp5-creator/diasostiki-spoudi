// The grading worker accepts at most 12 answers per request. Keep the
// response aligned even when a request fails or returns a short array.
export async function evaluateSaek(ai, items) {
  const results = [];
  for (let offset = 0; offset < items.length; offset += 12) {
    const chunk = items.slice(offset, offset + 12);
    try {
      const part = await ai.evaluateBatch(chunk);
      for (let i = 0; i < chunk.length; i++) results.push(part?.[i] ?? null);
    } catch { break; }
  }
  return items.map((_, i) => results[i] ?? null);
}

export function splitBatch(job, results) {
  const items = [], ready = [], pending = [];
  job.items.forEach((item, i) => {
    const result = results?.[i];
    if (result?.ok && ['correct','incorrect','partial','uncertain'].includes(result.verdict)) {
      items.push(item);
      ready.push(result);
    } else pending.push(item);
  });
  return { items, results: ready, pending };
}
