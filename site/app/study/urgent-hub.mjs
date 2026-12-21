/**
 * R4-09: one «Επείγοντα» page that gathers «Αλγόριθμοι ERC 2025» and «Θέματα επειγόντων».
 * Both pages stay where they are; this page is the single door with search and filters.
 */
import { CATEGORIES, TOPICS } from './protocols-data.mjs';
import { mountHub } from '../ui/hub-list.mjs';

const ALGO = 'Αλγόριθμοι ERC 2025';
const TOPIC = 'Θέματα επειγόντων';
const TRACKS = [
  ['bls', 'Βασική υποστήριξη ζωής ενηλίκων (BLS/AED)', 'Ανακοπή, αναπνοές, μαζάζ, απινιδωτής'],
  ['pbls', 'Παιδιατρική βασική υποστήριξη ζωής (PBLS)', 'Βρέφη και παιδιά'],
  ['ils', 'Άμεση υποστήριξη ζωής (ILS)', 'Ενδιάμεσο επίπεδο μεταξύ BLS και ALS'],
  ['phtls', 'Προνοσοκομειακή αντιμετώπιση τραύματος (PHTLS)', 'Τραύμα και αιμορραγία'],
  ['als', 'Προχωρημένη υποστήριξη ζωής (ALS)', 'Ρυθμοί ανακοπής και φροντίδα μετά την ανάνηψη'],
];
const label = (id) => CATEGORIES.find((c) => c.id === id)?.label || '';

export function urgentHub() {
  const items = [
    ...TRACKS.map(([id, name, note]) => ({ kind: ALGO, name, note, href: `algorithms.html#${id}` })),
    ...TOPICS.map((t) => ({ kind: TOPIC, name: t.name, note: label(t.category), href: `protocols.html?category=${t.category}` })),
  ];
  mountHub(document.getElementById('hubRoot'), { label: 'Αναζήτηση επείγοντος', placeholder: 'π.χ. θωρακικό άλγος, τραύμα, ανακοπή', kinds: [ALGO, TOPIC], items, emptyText: 'Δεν βρέθηκε επείγον. Δοκίμασε άλλη λέξη ή διάλεξε «Όλα».' });
}
