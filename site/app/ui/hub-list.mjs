/**
 * One searchable list with kind chips, used by «Βιβλιοθήκη» (R4-08) and «Επείγοντα» (R4-09).
 * mountHub(root, {label, placeholder, kinds, items, emptyText}) builds search, chips, count and one row per item.
 * Nothing is removed from where it lives today; the rows are doors to the existing pages.
 */
const fold = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export function mountHub(root, { label, placeholder, kinds, items, emptyText = 'Δεν βρέθηκε τίποτα. Δοκίμασε άλλη λέξη ή διάλεξε «Όλα».' }) {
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
  function paint() {
    const needle = fold(input.value.trim());
    const hits = items.filter((i) => (!kind || i.kind === kind) && (!needle || fold(`${i.name} ${i.note} ${i.kind}`).includes(needle)));
    list.replaceChildren(...hits.map(row));
    count.textContent = hits.length ? `${hits.length} αποτελέσματα` : emptyText;
  }
  input.addEventListener('input', paint);
  paint();
}
