/**
 * One searchable list with kind chips, used by «Βιβλιοθήκη» (R4-08) and «Επείγοντα» (R4-09).
 * mountHub(root, {label, placeholder, kinds, items, emptyText}) builds search, chips, count and one row per item.
 * Nothing is removed from where it lives today; the rows are doors to the existing pages.
 */
const fold = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export function mountHub(root, { label, placeholder, kinds, items, loadDetails, emptyText = 'Δεν βρέθηκε τίποτα. Δοκίμασε άλλη λέξη ή διάλεξε «Όλα».' }) {
  const input = el('input', { type: 'search', placeholder, autocomplete: 'off' });
  const chips = el('div', { className: 'lib-filters' });
  chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Είδος');
  const count = el('p', { className: 'lib-count' });
  count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite');
  const list = el('div', { className: 'b-glist lib-list' });
  root.replaceChildren(el('label', { className: 'lib-search' }, el('span', { textContent: label }), input), chips, count, list);
  let kind = '';
  const chip = (text, value) => {
    const b = el('button', { type: 'button', textContent: text });
    b.dataset.kind = value; b.setAttribute('aria-pressed', String(value === kind));
    b.addEventListener('click', () => { kind = value; for (const x of chips.children) x.setAttribute('aria-pressed', String(x.dataset.kind === kind)); paint(); });
    return b;
  };
  chips.append(chip('Όλα', ''), ...kinds.map((k) => chip(k, k)));
  const row = (i) => {
    const a = el('a', { href: i.href }, el('span', { className: 'b-li-t' }, el('b', { textContent: i.name }), el('span', { textContent: `${i.kind} · ${i.note}` })));
    if (i.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  };
  let details = [], loading = false, partial = false;
  const more = el('button', { type:'button', className:'b-btn', textContent:'Περισσότερα αποτελέσματα' });

  // Put the requested title before a description that happens to contain it.
  function prioritizeTitle(hits, needle) {
    if (!needle) return hits;
    const exact = hits.findIndex(item => fold(item.name) === needle);
    if (exact > 0) hits.unshift(...hits.splice(exact, 1));
    return hits;
  }

  function paint(limit=20) {
    const needle = fold(input.value.trim());
    const pool = needle ? items.concat(details) : items;
    const matches = pool.filter(i => (!kind || i.kind === kind) &&
      (!needle || (i.matches ? i.matches(needle) : fold([i.name,i.note,i.kind,i.caption].join(' ')).includes(needle))));
    const unique = new Map();
    for (const item of matches) {
      if (!unique.has(item.href)) unique.set(item.href,item);
    }
    const hits = prioritizeTitle([...unique.values()],needle);
    const visible = loadDetails ? hits.slice(0,limit) : hits;
    list.replaceChildren(...visible.map(row));
    if (visible.length < hits.length) root.append(more);
    else more.remove();
    more.onclick = () => {
      paint(limit+20);
      list.children[limit]?.focus();
    };
    const status = hits.length ? `${hits.length} ${hits.length===1?'αποτέλεσμα':'αποτελέσματα'}` : emptyText;
    count.textContent = needle && loading ? 'Αναζήτηση στο υλικό…' : status +
      (needle && partial ? ' Δεν φορτώθηκε όλο το υλικό. Δοκίμασε ανανέωση.' : '');

  }
  input.addEventListener('input', () => paint());
  if (loadDetails) input.addEventListener('input', async () => {
    loading=true;
    paint();
    try {
      const result=await loadDetails();
      details=result.items;
      partial=result.partial;
    } catch { partial=true; }
    finally { loading=false; paint(); }
  }, {once:true});
  paint();
}
