/**
 * R4-48 (chapter side): a SAEK chapter that has a newer guidance post in «Ενημέρωση» says so, with a link to the post.
 * Links come from content/enimerosi/chapter-links.json (certain matches only).
 */
const m = /saek-course-(\d\d)\.html/.exec(location.pathname);
if (m) {
  const base = new URL('../../', import.meta.url).href;
  Promise.all([
    fetch(base + 'content/enimerosi/chapter-links.json').then((r) => r.json()),
    fetch(base + 'content/enimerosi/posts.json').then((r) => r.json()),
  ]).then(([links, feed]) => {
    const course = Number(m[1]);
    for (const item of (links.links || []).filter((x) => x.course === course)) {
      const post = (feed.posts || []).find((p) => p.id === item.post);
      const lesson = document.getElementById('lesson-' + item.lesson);
      if (!post || !lesson || lesson.querySelector('.ls-news')) continue;
      const box = document.createElement('p');
      box.className = 'ls-news';
      const a = document.createElement('a');
      a.href = base + 'index.html#enimerosi';
      a.textContent = 'Υπάρχει νεότερη οδηγία: ' + post.title;
      box.append(a);
      const first = lesson.querySelector('.reader-paragraph, .lesson-more>p') || lesson.lastElementChild;
      first.parentNode.insertBefore(box, first);
    }
  }).catch(() => {});
}
