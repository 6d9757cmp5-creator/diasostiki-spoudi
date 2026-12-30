// Keep the practice link beside its reading passage in all three views.
export function insertPractice(chapter, box, topic) {
  const paragraphs = [...chapter.querySelectorAll('.reader-paragraph')];
  const index = paragraphs.findIndex(p => topic.test(p.textContent));
  const target = paragraphs[index < 0 ? paragraphs.length - 1 : index];
  if (!target) { chapter.append(box); return; }
  box.dataset.returnParagraph = String(paragraphs.indexOf(target));
  // The reader and the practice modules can finish in either order. Never
  // separate a passage or its SOS reminder from their note and report actions.
  let anchor = target;
  for (const name of ['ls-tools', 'lesson-sos', 'ls-tools']) {
    const next = anchor.nextElementSibling;
    if (next?.classList.contains(name)) anchor = next;
  }
  anchor.after(box);
}
