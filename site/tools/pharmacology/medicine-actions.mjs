import { studyPoint, snapshot } from '../../app/study/standard-actions.mjs?v=12';
import { watchNoteScope, revealNote, takeReturn } from '../../app/study/note-return.mjs?v=2';
import { medicineLocation, medicinePoint } from '../../services/report/fixed-points.mjs?v=2';

export function medicineActions(catalog, findCard) {
  // Decorate just the cards being read. Filtering rebuilds them and invalidates their menus.
  const search = document.querySelector('.ph-quick-search');
  if (search) {
    const measure = () => {
      const top = parseFloat(getComputedStyle(search).top) || 0;
      const offset = Math.ceil(top + search.getBoundingClientRect().height + 12);
      // The sticky search covers both the drug cards and their scope notices.
      const area = search.closest('main') || catalog;
      area.style.setProperty('--reading-inset', offset + 'px');
    };
    measure();
    if (window.ResizeObserver) new ResizeObserver(measure).observe(search);
  }
  let current = new AbortController();
  const original = new Map();
  function attach(card) {
    if (!card?.open || !catalog.contains(card) || !card.matches('.ph-card')) return;
    const medicine = Number(card.id.slice(5));
    const title = card.querySelector('.ph-card-name').textContent;
    const notes = snapshot();
    for (const row of card.querySelectorAll('p[data-medicine-field]')) {
      if (row.dataset.studyPoint) continue;
      const id = medicinePoint(medicine, row.dataset.medicineField);
      if (!id) continue;
      original.set(row, row.cloneNode(true));
      const label = title + ' · ' + row.querySelector('strong').textContent;
      row.id = id;
      studyPoint(row, id, label, takeReturn(medicineLocation(id).href), notes, undefined, current.signal);
    }
  }
  function reset() {
    current.abort();
    current = new AbortController();
    for (const [row, copy] of original) {
      if (row.isConnected) row.replaceWith(copy);
    }
    original.clear();
    catalog.querySelectorAll('.ph-card[open]').forEach(attach);
  }
  function follow() {
    const target = medicineLocation(location.hash.slice(1));
    if (!target) return;
    const card = findCard(target.medicine);
    if (!card) return;
    card.open = true;
    attach(card);
    revealNote(document.getElementById(target.id)?.querySelector('.gs-passage'));
  }
  catalog.addEventListener('focusin', keepControlVisible);
  catalog.addEventListener('toggle', e => attach(e.target), true);
  catalog.addEventListener('pharma:render', reset);
  watchNoteScope(reset);
  window.addEventListener('hashchange', follow);
  catalog.querySelectorAll('.ph-card[open]').forEach(attach);
  follow();
}

// Native Tab scrolling only sees the viewport, not the pinned search and consent notice.
function keepControlVisible(event) {
  const control = event.target;
  if (!control.matches('button,summary,a')) return;
  requestAnimationFrame(() => {
    if (control !== document.activeElement) return;
    const rect = control.getBoundingClientRect();
    const search = document.querySelector('.ph-quick-search')?.getBoundingClientRect();
    const notice = document.getElementById('consentBar')?.getBoundingClientRect();
    const top = (search?.bottom || 0) + 10;
    const bottom = (notice?.top ?? innerHeight) - 10;
    if (rect.top >= top && rect.bottom <= bottom) return;
    const middle = Math.max(top, (top + bottom - rect.height) / 2);
    scrollBy({top:rect.top - middle, behavior:'instant'});
  });
}
