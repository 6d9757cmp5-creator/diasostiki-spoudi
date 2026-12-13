#!/usr/bin/env node
/* Ερώτηση της ημέρας για το README: η ίδια ερώτηση με το Telegram (quizPool/quizOfDay), ως κάρτα SVG.
   Τυπώνει μία κάρτα στο stdout, για να τη γράψει η δημοσίευση στο Pages:
     node build-qotd.mjs question|answer wide|narrow > qotd.svg
   Δεν γράφεται κανένα νέο κείμενο ύλης: ερώτηση, επιλογές και κεφάλαιο έρχονται αυτούσια από την τράπεζα. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { quizPool, quizOfDay, dayNumber } from '../telegram/post.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));

const MONTHS = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
const DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const LETTERS = ['Α', 'Β', 'Γ', 'Δ'];
const FONT = 'Segoe UI, Roboto, Helvetica, Arial, sans-serif';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Σπάει το κείμενο σε γραμμές με βάση πλάτος σε pixel (μέσο πλάτος γράμματος ≈ 0,56 του μεγέθους). */
export function wrap(text, width, size) {
  const max = Math.max(8, Math.floor(width / (size * 0.56)));
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + word).length > max) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  return lines;
}

export function dateLabel(day) {
  const d = new Date(day * 86400000);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Η κάρτα: kind 'question' (χωρίς λύση) ή 'answer' (η σωστή επιλογή πράσινη, οι άλλες σβηστές). */
export function card(quiz, { kind = 'question', width = 848, day = dayNumber(), position, total } = {}) {
  const pad = width < 600 ? 20 : 32;
  const inner = width - pad * 2;
  const qSize = width < 600 ? 17 : 20;
  const oSize = width < 600 ? 14.5 : 16;
  const parts = [];
  let y = pad + 22;

  // Κεφαλίδα: ζωντανή κουκκίδα, ημερομηνία, θέση στην τράπεζα.
  parts.push(`<circle class="live" cx="${pad + 6}" cy="${y - 5}" r="5" fill="#3dfc8f"/>`);
  parts.push(`<text x="${pad + 20}" y="${y}" font-size="13" font-weight="700" letter-spacing="1.5" fill="#3dfc8f">${kind === 'answer' ? 'ΑΠΑΝΤΗΣΗ' : 'ΕΡΩΤΗΣΗ ΤΗΣ ΗΜΕΡΑΣ'}</text>`);
  const meta = [dateLabel(day), position && total ? `${position}/${total}` : ''].filter(Boolean).join(' · ');
  if (width < 600) { y += 20; parts.push(`<text x="${pad}" y="${y}" font-size="12.5" fill="#7fa8a0">${esc(meta)}</text>`); }
  else parts.push(`<text x="${width - pad}" y="${y}" text-anchor="end" font-size="12.5" fill="#7fa8a0">${esc(meta)}</text>`);
  y += 20;

  for (const line of wrap(quiz.question, inner, qSize)) {
    y += qSize + 8;
    parts.push(`<text x="${pad}" y="${y}" font-size="${qSize}" font-weight="600" fill="#eafff3">${esc(line)}</text>`);
  }
  y += 16;

  quiz.options.forEach((opt, i) => {
    const right = kind === 'answer' && i === quiz.correct;
    const dim = kind === 'answer' && !right;
    const lines = wrap(opt, inner - 58, oSize);
    const h = lines.length * (oSize + 6) + 20;
    const fill = right ? '#0f3b28' : '#0d2228';
    const stroke = right ? '#3dfc8f' : '#1f3d45';
    parts.push(`<g opacity="${dim ? 0.45 : 1}"><rect x="${pad}" y="${y}" width="${inner}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${right ? 2 : 1.2}"/>`);
    parts.push(`<circle cx="${pad + 24}" cy="${y + h / 2}" r="13" fill="${right ? '#3dfc8f' : '#16343b'}"/><text x="${pad + 24}" y="${y + h / 2 + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${right ? '#06231a' : '#9fd8c4'}">${right ? '✓' : LETTERS[i]}</text>`);
    lines.forEach((line, k) => {
      parts.push(`<text x="${pad + 48}" y="${y + 10 + (k + 1) * (oSize + 6) - 4}" font-size="${oSize}" fill="${right ? '#c9f5dc' : '#d5e9e4'}">${esc(line)}</text>`);
    });
    parts.push('</g>');
    y += h + 10;
  });

  y += 6;
  const foot = kind === 'answer'
    ? quiz.explanation
    : 'Σκέψου την απάντηση και άνοιξε τη λύση από κάτω.';
  for (const line of wrap(foot, inner, 13)) {
    y += 19;
    parts.push(`<text x="${pad}" y="${y}" font-size="13" fill="#7fa8a0">${esc(line)}</text>`);
  }
  y = Math.ceil(y + pad);

  const label = kind === 'answer'
    ? `Σωστή απάντηση: ${quiz.options[quiz.correct]}`
    : `Ερώτηση της ημέρας: ${quiz.question} ${quiz.options.map((o, i) => `${LETTERS[i]}) ${o}`).join(' ')}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${y}" viewBox="0 0 ${width} ${y}" role="img" aria-label="${esc(label)}">
  <title>${esc(label)}</title>
  <style>
    .live { animation: pulse 1.6s ease-in-out infinite; transform-origin: ${pad + 6}px ${pad + 17}px; }
    @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.7); } }
    @media (prefers-reduced-motion: reduce) { .live { animation: none; } }
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${y - 2}" rx="18" fill="#08161b" stroke="#1d3a42" stroke-width="2"/>
  <g font-family="${FONT}">
  ${parts.join('\n  ')}
  </g>
</svg>
`;
}

export function todaysCard(kind, width, day = dayNumber()) {
  const bank = read('content/saek/exam-bank.json');
  const mcq = read('content/saek/exam-mcq.json');
  const pool = quizPool(bank, mcq).map((i) => ({ ...i, wrong: mcq[i.id] }));
  const quiz = quizOfDay(pool, day);
  if (!quiz) throw new Error('Η τράπεζα δεν έδωσε ερώτηση');
  const position = pool.findIndex((i) => i.id === quiz.id) + 1;
  return card(quiz, { kind, width, day, position, total: pool.length });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const kind = process.argv[2] === 'answer' ? 'answer' : 'question';
  const width = process.argv[3] === 'narrow' ? 420 : 848;
  process.stdout.write(todaysCard(kind, width));
}
