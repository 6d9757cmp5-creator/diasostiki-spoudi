#!/usr/bin/env node
/* Ζωντανές κάρτες SVG για το README, που ξαναφτιάχνονται σε κάθε δημοσίευση:
   - stats: οι αριθμοί της ύλης, από τις ίδιες μετρήσεις με τα badges (countStats).
   - news: η τρέχουσα έκδοση και οι τελευταίες αλλαγές, αυτούσιες από το site/version.json.
   Τυπώνει μία κάρτα στο stdout, για να τη γράψει η δημοσίευση στο Pages:
     node build-cards.mjs stats|news wide|narrow > κάρτα.svg */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countStats } from './build-stats.mjs';
import { wrap } from './build-qotd.mjs';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MONTHS = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];

const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LABELS_EN = { eoppep: 'EOPPEP questions', saekQuestions: 'SAEK questions', saekCourses: 'SAEK lessons', pages: 'app pages', lexicon: 'medical terms' };

const FONT = 'Segoe UI, Roboto, Helvetica, Arial, sans-serif';
const TILES = [
  ['eoppep', 'ερωτήσεις ΕΟΠΠΕΠ', '#3dfc8f'],
  ['saekQuestions', 'ερωτήσεις ΣΑΕΚ', '#3dfc8f'],
  ['saekCourses', 'μαθήματα ΣΑΕΚ', '#3dfc8f'],
  ['pages', 'σελίδες εφαρμογής', '#3dfc8f'],
  ['lexicon', 'ιατρικοί όροι', '#3dfc8f'],
];

// Οι κάρτες δεν έχουν φόντο: δένουν με τη σελίδα. Για το φωτεινό θέμα του GitHub αλλάζουν μόνο τα χρώματα.
const LIGHT = {
  '#f0f6fc': '#1f2328', '#e6edf3': '#1f2328', '#c9d1d9': '#424a53', '#8b949e': '#59636e',
  '#161b22': '#f6f8fa', '#1c2128': '#eef1f4', '#21262d': '#d8dee4', '#30363d': '#d0d7de', '#3d444d': '#afb8c1',
  '#0d1117': '#ffffff', '#3dfc8f': '#1a7f37', '#06231a': '#ffffff',
};
export const toLight = (svg) => svg.replace(/#[0-9a-fA-F]{6}\b/g, (c) => LIGHT[c.toLowerCase()] || c);

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function statsCard(stats, width = 848, lang = 'el') {
  const en = lang === 'en';
  const narrow = width < 600;
  const cols = narrow ? 2 : 5;
  const pad = narrow ? 16 : 22;
  const gap = narrow ? 10 : 12;
  const tileW = (width - pad * 2 - gap * (cols - 1)) / cols;
  const tileH = 104;
  const rows = Math.ceil(TILES.length / cols);
  const top = 50;
  const height = top + rows * tileH + (rows - 1) * gap + pad;
  const tiles = TILES.map(([key, label0, color], i) => {
    const label = en ? LABELS_EN[key] : label0;
    const c = i % cols, r = Math.floor(i / cols);
    // Στο στενό, το τελευταίο μόνο του κεντράρεται.
    const lastAlone = narrow && i === TILES.length - 1 && TILES.length % cols === 1;
    const x = lastAlone ? (width - tileW) / 2 : pad + c * (tileW + gap);
    const y = top + r * (tileH + gap);
    const cx = x + tileW / 2;
    return `<g class="tile" style="animation-delay:${(i * 0.12).toFixed(2)}s">
    <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="14" fill="#161b22" stroke="#30363d" stroke-width="1.2"/>
    <rect x="${x + 14}" y="${y + tileH - 16}" width="${tileW - 28}" height="4" rx="2" fill="#21262d"/>
    <rect class="bar" x="${x + 14}" y="${y + tileH - 16}" width="${tileW - 28}" height="4" rx="2" fill="${color}" style="animation-delay:${(0.3 + i * 0.12).toFixed(2)}s"/>
    <text x="${cx}" y="${y + 50}" text-anchor="middle" font-size="${narrow ? 28 : 30}" font-weight="800" fill="#f0f6fc">${esc(stats[key])}</text>
    <text x="${cx}" y="${y + 74}" text-anchor="middle" font-size="13" fill="#c9d1d9">${esc(label)}</text>
  </g>`;
  }).join('\n  ');
  const label = TILES.map(([k, l]) => `${stats[k]} ${l}`).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc((en ? 'The material in numbers: ' : 'Η ύλη σε αριθμούς: ') + label)}">
  <title>${esc((en ? 'The material in numbers: ' : 'Η ύλη σε αριθμούς: ') + label)}</title>
  <style>
    .tile { opacity: 0; animation: up .7s ease-out forwards; }
    @keyframes up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    .bar { transform-box: fill-box; transform-origin: left center; transform: scaleX(0); animation: fill 1.4s cubic-bezier(.2,.8,.2,1) forwards; }
    @keyframes fill { to { transform: scaleX(1); } }
    .live { animation: pulse 1.6s ease-in-out infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
    .sweep { animation: sweep 5s linear infinite; }
    @keyframes sweep { from { transform: translateX(-160px); } to { transform: translateX(${width + 160}px); } }
    @media (prefers-reduced-motion: reduce) { .tile, .bar, .live, .sweep { animation: none; opacity: 1; transform: none; } .sweep { display: none; } }
  </style>
  <defs>
    <linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#3dfc8f" stop-opacity="0"/><stop offset=".5" stop-color="#3dfc8f" stop-opacity=".08"/><stop offset="1" stop-color="#3dfc8f" stop-opacity="0"/></linearGradient>
    <clipPath id="card"><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18"/></clipPath>
  </defs>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="none"/>
  <g font-family="${FONT}">
  <circle class="live" cx="${pad + 6}" cy="27" r="5" fill="#3dfc8f"/>
  <text x="${pad + 20}" y="32" font-size="13" font-weight="700" letter-spacing="1.5" fill="#3dfc8f">${en ? 'THE MATERIAL IN NUMBERS' : 'Η ΥΛΗ ΣΕ ΑΡΙΘΜΟΥΣ'}</text>
  ${tiles}
  </g>
</svg>
`;
}

/** Οι τελευταίες αλλαγές: γραμμές «έκδοση — κείμενο» του version.json, νεότερη πρώτη. */
export function latestNotes(version, count = 3) {
  return String(version.notes || '').split('\n')
    .map((line) => line.match(/^(\d+\.\d+\.\d+)\s*[—–-]\s*(.+)$/))
    .filter(Boolean)
    .map(([, v, text]) => ({ v, text: text.trim() }))
    .slice(-count)
    .reverse();
}

export function newsCard(version, width = 848, lang = 'el') {
  const en = lang === 'en';
  const narrow = width < 600;
  const pad = narrow ? 16 : 24;
  const inner = width - pad * 2;
  const [y0, m0, d0] = String(version.build || '').split('-').map(Number);
  const date = d0 ? (en ? `${d0} ${MONTHS_EN[m0 - 1]} ${y0}` : `${d0} ${MONTHS[m0 - 1]} ${y0}`) : '';
  const parts = [];
  let y = 66;
  latestNotes(version).forEach((note, i) => {
    const lines = wrap(note.text, inner - 92, 14.5);
    const h = lines.length * 21 + 22;
    parts.push(`<g class="row" style="animation-delay:${(i * 0.15).toFixed(2)}s">
    <rect x="${pad}" y="${y}" width="${inner}" height="${h}" rx="12" fill="${i === 0 ? '#1c2128' : '#161b22'}" stroke="${i === 0 ? '#3d444d' : '#30363d'}" stroke-width="1.2"/>
    <rect x="${pad + 12}" y="${y + 12}" width="66" height="22" rx="11" fill="${i === 0 ? '#3dfc8f' : '#21262d'}"/>
    <text x="${pad + 45}" y="${y + 27.5}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${i === 0 ? '#06231a' : '#c9d1d9'}">v${note.v.split('.').pop()}</text>
    ${lines.map((l, k) => `<text x="${pad + 90}" y="${y + 28 + k * 21}" font-size="14.5" fill="#e6edf3">${esc(l)}</text>`).join('')}
  </g>`);
    y += h + 10;
  });
  const height = Math.ceil(y + pad - 10);
  const title = `${en ? "What's new: version" : 'Τι νέο: έκδοση'} ${version.version}${date ? ', ' + date : ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title + '. ' + latestNotes(version).map((n) => n.text).join(' '))}">
  <title>${esc(title)}</title>
  <style>
    .row { opacity: 0; animation: up .6s ease-out forwards; }
    @keyframes up { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    .live { animation: pulse 1.6s ease-in-out infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
    @media (prefers-reduced-motion: reduce) { .row, .live { animation: none; opacity: 1; transform: none; } }
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="none"/>
  <g font-family="${FONT}">
  <circle class="live" cx="${pad + 6}" cy="30" r="5" fill="#3dfc8f"/>
  <text x="${pad + 20}" y="35" font-size="13" font-weight="700" letter-spacing="1.5" fill="#3dfc8f">${en ? 'WHAT’S NEW' : 'ΤΙ ΝΕΟ'}</text>
  <text x="${width - pad}" y="35" text-anchor="end" font-size="12.5" fill="#8b949e">${esc('v' + version.version + (date ? ' · ' + date : ''))}</text>
  ${parts.join('\n  ')}
  </g>
</svg>
`;
}

/** Το Διεθνές πρότυπο paramedic σε αριθμούς, διαβασμένο κάθε φορά από το global-standard.json (μόνο ανάγνωση). */
export function paramedicStats(data) {
  const lessons = data.levels.flatMap((l) => l.lessons || []);
  const sources = new Set(lessons.flatMap((x) => (x.sources || []).map((s) => (typeof s === 'string' ? s : JSON.stringify(s)))));
  const quiz = lessons.reduce((n, x) => n + (x.quiz || []).length, 0) + (data.exams || []).reduce((n, e) => n + (e.questions || []).length, 0);
  const minutes = lessons.reduce((n, x) => n + (x.minutes || 0), 0);
  const raw = {
    levels: data.levels.length,
    lessons: lessons.length,
    hours: Math.round(minutes / 60),
    questions: quiz,
    osce: lessons.filter((x) => x.osce && Object.keys(x.osce).length).length,
    sources: sources.size,
  };
  for (const [k, v] of Object.entries(raw)) if (!Number.isInteger(v) || v <= 0) throw Error('Empty paramedic count: ' + k);
  return raw;
}

const LEVELS_EL = ['Βασικές επιστήμες', 'Κλινική εκτίμηση', 'Φαρμακολογία', 'Αεραγωγός, καρδιολογία', 'Ειδικά περιστατικά', 'Εξειδίκευση'];
const LEVELS_EN = ['Foundations', 'Clinical assessment', 'Pharmacology', 'Airway, cardiology', 'Special cases', 'Specialisation'];

export function paramedicCard(p, width = 848, lang = 'el') {
  const en = lang === 'en';
  const narrow = width < 600;
  const pad = narrow ? 16 : 22;
  const n = Math.min(p.levels, LEVELS_EL.length);
  const names = (en ? LEVELS_EN : LEVELS_EL).slice(0, n);
  // Η διαδρομή των επιπέδων: μία γραμμή στο φαρδύ, δύο σειρές των τριών στο στενό.
  const perRow = narrow ? 3 : n;
  const rowsL = Math.ceil(n / perRow);
  const trackTop = 64, rowH = 78;
  const stepW = (width - pad * 2) / perRow;
  const nodes = names.map((name, i) => {
    const r = Math.floor(i / perRow), c = i % perRow;
    const cx = pad + stepW * c + stepW / 2, cy = trackTop + r * rowH + 16;
    const label = i === n - 1 ? '+' : String(i + 1);
    const words = name.split(' ');
    const lines = name.length > (narrow ? 14 : 18) && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [name];
    return `<g class="tile" style="animation-delay:${(i * 0.1).toFixed(2)}s">
    <circle cx="${cx}" cy="${cy}" r="16" fill="#161b22" stroke="#3dfc8f" stroke-width="1.5"/>
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="#3dfc8f">${label}</text>
    ${lines.map((l, k) => `<text x="${cx}" y="${cy + 36 + k * 15}" text-anchor="middle" font-size="12.5" fill="#c9d1d9">${esc(l)}</text>`).join('')}
  </g>`;
  }).join('\n  ');
  const lines = Array.from({ length: rowsL }, (_, r) => {
    const cy = trackTop + r * rowH + 16;
    const inRow = Math.min(perRow, n - r * perRow);
    const x1 = pad + stepW / 2, x2 = pad + stepW * (inRow - 1) + stepW / 2;
    return `<line x1="${x1}" y1="${cy}" x2="${x2}" y2="${cy}" stroke="#30363d" stroke-width="1.5" stroke-dasharray="3 5"/>`;
  }).join('');
  const tilesDef = [
    ['lessons', en ? 'lessons' : 'μαθήματα'],
    ['hours', en ? 'hours of study' : 'ώρες μελέτης'],
    ['questions', en ? 'questions' : 'ερωτήσεις'],
    ['osce', en ? 'OSCE scenarios' : 'σενάρια OSCE'],
    ['sources', en ? 'sources' : 'πηγές'],
  ];
  const cols = narrow ? 2 : 5, gap = narrow ? 10 : 12, tileH = 104;
  const tileW = (width - pad * 2 - gap * (cols - 1)) / cols;
  const tilesTop = trackTop + rowsL * rowH + 8;
  const tileRows = Math.ceil(tilesDef.length / cols);
  const tiles = tilesDef.map(([key, label], i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const lastAlone = narrow && i === tilesDef.length - 1 && tilesDef.length % cols === 1;
    const x = lastAlone ? (width - tileW) / 2 : pad + c * (tileW + gap);
    const y = tilesTop + r * (tileH + gap), cx = x + tileW / 2;
    return `<g class="tile" style="animation-delay:${(0.5 + i * 0.1).toFixed(2)}s">
    <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="14" fill="#161b22" stroke="#30363d" stroke-width="1.2"/>
    <rect x="${x + 14}" y="${y + tileH - 16}" width="${tileW - 28}" height="4" rx="2" fill="#21262d"/>
    <rect class="bar" x="${x + 14}" y="${y + tileH - 16}" width="${tileW - 28}" height="4" rx="2" fill="#3dfc8f" style="animation-delay:${(0.8 + i * 0.12).toFixed(2)}s"/>
    <text x="${cx}" y="${y + 50}" text-anchor="middle" font-size="${narrow ? 28 : 30}" font-weight="800" fill="#f0f6fc">${esc(p[key].toLocaleString('el-GR'))}</text>
    <text x="${cx}" y="${y + 74}" text-anchor="middle" font-size="13" fill="#c9d1d9">${esc(label)}</text>
  </g>`;
  }).join('\n  ');
  const footY = tilesTop + tileRows * tileH + (tileRows - 1) * gap + 30;
  const height = footY + pad - 6;
  const title = (en ? 'International paramedic standard: ' : 'Διεθνές πρότυπο paramedic: ') + tilesDef.map(([k, l]) => `${p[k]} ${l}`).join(', ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    .tile { opacity: 0; animation: up .7s ease-out forwards; }
    @keyframes up { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    .bar { transform-box: fill-box; transform-origin: left center; transform: scaleX(0); animation: fill 1.4s cubic-bezier(.2,.8,.2,1) forwards; }
    @keyframes fill { to { transform: scaleX(1); } }
    .live { animation: pulse 1.6s ease-in-out infinite; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
    @media (prefers-reduced-motion: reduce) { .tile, .bar, .live { animation: none; opacity: 1; transform: none; } }
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="none"/>
  <g font-family="${FONT}">
  <circle class="live" cx="${pad + 6}" cy="27" r="5" fill="#3dfc8f"/>
  <text x="${pad + 20}" y="32" font-size="13" font-weight="700" letter-spacing="1.5" fill="#3dfc8f">${en ? 'INTERNATIONAL PARAMEDIC STANDARD' : 'ΔΙΕΘΝΕΣ ΠΡΟΤΥΠΟ PARAMEDIC'}</text>
  ${lines}
  ${nodes}
  ${tiles}
  <text x="${width / 2}" y="${footY}" text-anchor="middle" font-size="12.5" fill="#8b949e">NREMT · UK BSc Paramedic Science · ERC 2025</text>
  </g>
</svg>
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const width = process.argv[3] === 'narrow' ? 420 : 848;
  const lang = process.argv[4] === 'en' ? 'en' : 'el';
  const light = process.argv[5] === 'light';
  const kind = process.argv[2];
  const svg = kind === 'news'
    ? newsCard(JSON.parse(readFileSync(join(SITE, 'version.json'), 'utf8')), width, lang)
    : kind === 'paramedic'
      ? paramedicCard(paramedicStats(JSON.parse(readFileSync(join(SITE, 'global-standard', 'global-standard.json'), 'utf8'))), width, lang)
      : statsCard(countStats(), width, lang);
  process.stdout.write(light ? toLight(svg) : svg);
}
