// Keep the practice link beside its reading passage in all three views.
export function insertPractice(chapter, box, topic) {
  const paragraphs = [...chapter.querySelectorAll('.reader-paragraph')];
  const index = paragraphs.findIndex(p => topic.test(p.textContent));
  const target = paragraphs[index < 0 ? paragraphs.length - 1 : index];
  if (!target) { chapter.append(box); return; }
  box.dataset.returnParagraph = String(paragraphs.indexOf(target));
  const next = target.nextElementSibling;
  const anchor = next?.classList.contains('lesson-sos') ? next : target;
  anchor.after(box);
}
