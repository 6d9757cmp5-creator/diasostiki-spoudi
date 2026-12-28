/**
 * R4-09: one «Επείγοντα» page that gathers «Αλγόριθμοι ERC 2025» and «Θέματα επειγόντων».
 * Both pages stay where they are; this page is the single door with search and filters.
 */
import { CATEGORIES, TOPICS } from './protocols-data.mjs';
import { mountHub } from '../ui/hub-list.mjs?v=9';

const ALGO = 'Αλγόριθμοι ERC 2025';
const TOPIC = 'Θέματα επειγόντων';
const LESSON = 'Μελέτη';
const READINGS = [
  ['Υπογλυκαιμία και διαβητικό επείγον',10,11],
  ['Αναφυλαξία και σοβαρή αλλεργική αντίδραση',10,12],
  ['Επιληπτική κρίση και μετακριτική περίοδος',10,14],
  ['Δηλητηρίαση και υπερδοσολογία',10,15],
  ['Εγκαύματα και εισπνευστική κάκωση',14,12],
  ['Υποθερμία τραυματία και πρόληψη',14,13],
  ['Θερμοπληξία και θερμικές διαταραχές',10,4],
  ['Ανακοπή και αναγνώριση',16,7],
];
const TRACKS = [
  ['bls', 'Βασική υποστήριξη ζωής ενηλίκων (BLS/AED)', 'Ανακοπή, αναπνοές, συμπιέσεις, απινιδωτής'],
  ['pbls', 'Παιδιατρική βασική υποστήριξη ζωής (PBLS)', 'Βρέφη και παιδιά'],
  ['ils', 'Άμεση υποστήριξη ζωής (ILS)', 'Ενδιάμεσο επίπεδο μεταξύ BLS και ALS'],
  ['phtls', 'Προνοσοκομειακή αντιμετώπιση τραύματος (PHTLS)', 'Τραύμα και αιμορραγία'],
  ['als', 'Προχωρημένη υποστήριξη ζωής (ALS)', 'Ρυθμοί ανακοπής και φροντίδα μετά την ανάνηψη'],
];
const label = (id) => CATEGORIES.find((c) => c.id === id)?.label || '';

export function urgentItems() {
  return [
    ...TRACKS.map(([id, name, note]) => ({ kind: ALGO, name, note, href: `algorithms.html#${id}` })),
    ...TOPICS.map((t) => ({ kind: TOPIC, name: t.name, note: label(t.category), caption: [t.scenario, t.focus].join(' '), href: `protocols.html?category=${t.category}&topic=${t.id}` })),
    ...READINGS.map(([name,course,chapter]) => ({
      kind: LESSON, name, note: `ΣΑΕΚ · Μάθημα ${course}, κεφάλαιο ${chapter}`,
      href: `saek-course-${course}.html#lesson-${chapter}`
    })),
    {kind: LESSON, name:'Πνιγμός στο νερό', note:'Ορισμός και πρόληψη · Παγκόσμιος Οργανισμός Υγείας (στα αγγλικά)', href:'https://www.who.int/news-room/fact-sheets/detail/drowning', external:true},
  ];
}

export function urgentHub() {
  const items = urgentItems();
  mountHub(document.getElementById('hubRoot'), { label: 'Αναζήτηση επείγοντος', placeholder: 'π.χ. θωρακικό άλγος, τραύμα, ανακοπή', kinds: [ALGO, TOPIC, LESSON], items, emptyText: 'Δεν βρέθηκε επείγον. Δοκίμασε άλλη λέξη ή διάλεξε «Όλα».' });
}
