// Anchors can change without loading a new document.
function openTopic(focus) {
  let key;
  try { key = decodeURIComponent(location.hash.slice(1)); }
  catch { return; }
  if (!key) return;
  const section = document.getElementById(key);
  if (!section?.matches('details.man-card')) return;
  section.open = true;
  if (focus) section.querySelector('summary')?.focus({preventScroll:true});
  section.scrollIntoView({block:'start', behavior:'instant'});
}
window.addEventListener('hashchange', () => openTopic(true));
openTopic(false);
