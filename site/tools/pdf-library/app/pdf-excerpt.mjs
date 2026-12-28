// The PDF.js text stream is readable in WebKit even without an async iterator.
const maxPages = 12;
const maxLength = 8000;

async function pageExcerpt(page, limit) {
  const reader = page.streamTextContent().getReader();
  let text = '';
  try {
    while (text.length < limit) {
      const {done, value} = await reader.read();
      if (done) return text;
      for (const item of value.items) {
        if (!item.str) continue;
        const space = text ? ' ' : '';
        text += space + item.str.slice(0, Math.max(0, limit - text.length - space.length));
        if (text.length >= limit) break;
      }
    }
    await reader.cancel();
    return text;
  } finally {
    reader.releaseLock();
  }
}

export async function readQuizExcerpt(engine, file) {
  const task = engine.getDocument({data:await file.arrayBuffer(), isEvalSupported:false});
  try {
    const doc = await task.promise;
    let text = '';
    for (let n = 1; n <= Math.min(maxPages, doc.numPages) && text.length < maxLength; n++) {
      const space = text ? ' ' : '';
      const part = await pageExcerpt(await doc.getPage(n), maxLength - text.length - space.length);
      if (part) text += space + part;
    }
    return text.trim();
  } finally {
    await task.destroy().catch(() => {});
  }
}
