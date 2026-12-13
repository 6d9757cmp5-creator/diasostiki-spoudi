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
  <text x="${width - pad}" y="32" text-anchor="end" font-size="12.5" fill="#8b949e">${en ? (narrow ? 'counted on every release' : 'counted automatically on every release') : (narrow ? 'μετριέται σε κάθε δημοσίευση' : 'μετριέται αυτόματα σε κάθε δημοσίευση')}</text>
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

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const width = process.argv[3] === 'narrow' ? 420 : 848;
  const lang = process.argv[4] === 'en' ? 'en' : 'el';
  const light = process.argv[5] === 'light';
  const svg = process.argv[2] === 'news'
    ? newsCard(JSON.parse(readFileSync(join(SITE, 'version.json'), 'utf8')), width, lang)
    : statsCard(countStats(), width, lang);
  process.stdout.write(light ? toLight(svg) : svg);
}
