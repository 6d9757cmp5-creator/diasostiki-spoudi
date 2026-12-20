/**
 * R4-08: one «Βιβλιοθήκη» — search and filters over the material pages. Nothing is removed from where it lives today;
 * this page only gathers the doors.
 */
const KINDS = ['PDF', 'Εικόνες', 'Βίντεο', 'Βιβλιογραφία', 'Εγχειρίδιο'];
const ITEMS = [
  { kind: 'Βίντεο', name: 'Βίντεο μαθημάτων', note: 'Εισαγωγή και ένα βίντεο ανά κεφάλαιο', href: 'saek-videos.html' },
  { kind: 'Εικόνες', name: 'Εικόνες κεφαλαίων', note: 'Οι εικόνες των κεφαλαίων της ύλης', href: 'saek-images.html' },
  { kind: 'Εγχειρίδιο', name: 'Εγχειρίδιο ανά μάθημα', note: 'Η σελίδα κάθε μαθήματος στο επίσημο εγχειρίδιο', href: 'study_map.html' },
  { kind: 'PDF', name: 'Τα PDF μου', note: 'Η προσωπική σου βιβλιοθήκη, αποθηκευμένη στη συσκευή', href: 'pdf-library.html' },
  { kind: 'PDF', name: 'Οδηγός Κατάρτισης', note: 'Επίσημο PDF του ΕΚΑΒ (2024), ανοίγει σε νέα καρτέλα', href: 'https://www.ekab.gr/files/2024/10/%CE%9F%CE%B4%CE%B7%CE%B3%CF%8C%CF%82_%CE%9A%CE%B1%CF%84%CE%AC%CF%81%CF%84%CE%B9%CF%83%CE%B7%CF%82_%CE%94%CE%B9%CE%B1%CF%83%CF%8E%CF%83%CF%84%CE%B7%CF%82-%CE%A0%CE%BB%CE%AE%CF%81%CF%89%CE%BC%CE%B1_%CE%91%CF%83%CE%B8%CE%B5%CE%BD%CE%BF%CF%86%CF%8C%CF%81%CE%BF%CF%85-%CE%A4%CE%B5%CE%BB%CE%B9%CE%BA%CF%8C%CF%82-7.10.2024.pdf', external: true },
  { kind: 'Βιβλιογραφία', name: 'Βιβλιογραφία διασώστη', note: 'Επίσημες πηγές και συγγράμματα', href: 'mentor-library.html' },
];
const fold = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function libraryHub() {
  const q = document.getElementById('libQ'), list = document.getElementById('libList'), box = document.getElementById('libFilters'), count = document.getElementById('libCount');
  let kind = '';
  const chip = (label, value) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.dataset.kind = value; b.setAttribute('aria-pressed', String(value === kind));
    b.addEventListener('click', () => { kind = value; for (const x of box.children) x.setAttribute('aria-pressed', String(x.dataset.kind === kind)); paint(); });
    return b;
  };
  box.replaceChildren(chip('Όλα', ''), ...KINDS.map((k) => chip(k, k)));
  const paint = () => {
    const needle = fold(q.value.trim());
    const hits = ITEMS.filter((i) => (!kind || i.kind === kind) && (!needle || fold(`${i.name} ${i.note} ${i.kind}`).includes(needle)));
    list.replaceChildren(...hits.map((i) => {
      const a = document.createElement('a');
      a.href = i.href;
      if (i.external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      const t = document.createElement('span'); t.className = 'b-li-t';
      const b = document.createElement('b'); b.textContent = i.name;
      const s = document.createElement('span'); s.textContent = `${i.kind} · ${i.note}`;
      t.append(b, s); a.append(t);
      return a;
    }));
    count.textContent = hits.length ? `${hits.length} αποτελέσματα` : 'Δεν βρέθηκε υλικό. Δοκίμασε άλλη λέξη ή διάλεξε «Όλα».';
  };
  q.addEventListener('input', paint);
  paint();
}
