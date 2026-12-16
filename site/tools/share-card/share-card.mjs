/** Add the share card (Open Graph and Twitter tags) to a page that has none, at build time. */
const SITE = 'https://6d9757cmp5-creator.github.io/diasostiki-spoudi/';
const IMAGE = SITE + 'media/ekab-share-card.jpg';
const ALT = 'Διασωστική Σπουδή. Μελέτη, σενάρια και επανάληψη δεξιοτήτων προνοσοκομειακής φροντίδας.';
const DEFAULT_DESCRIPTION = 'Δωρεάν, ανεξάρτητο βοήθημα για σπουδαστές και επαγγελματίες: προετοιμασία ΕΟΠΠΕΠ, σενάρια και επανάληψη δεξιοτήτων.';

const attr = text => text.replace(/\s+/g, ' ').trim().replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function withShareCard(bytes, publicPath) {
  const html = Buffer.isBuffer(bytes) ? bytes.toString('utf8') : String(bytes);
  if (/property=["']og:image["']/i.test(html)) return bytes;
  const title = /<title>([\s\S]*?)<\/title>/i.exec(html);
  if (!title) return bytes;
  const description = /<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i.exec(html)?.[1] ?? DEFAULT_DESCRIPTION;
  const url = SITE + (publicPath === 'index.html' ? '' : publicPath);
  const tags = [
    ['property', 'og:type', 'website'],
    ['property', 'og:locale', 'el_GR'],
    ['property', 'og:site_name', 'Διασωστική Σπουδή'],
    ['property', 'og:title', title[1]],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', IMAGE],
    ['property', 'og:image:type', 'image/jpeg'],
    ['property', 'og:image:width', '1280'],
    ['property', 'og:image:height', '640'],
    ['property', 'og:image:alt', ALT],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:image', IMAGE],
  ].filter(([, key]) => !new RegExp(`(property|name)=["']${key}["']`, 'i').test(html))
    .map(([kind, key, value]) => `<meta ${kind}="${key}" content="${attr(value)}">`).join('\n');
  const end = title.index + title[0].length;
  const out = html.slice(0, end) + '\n' + tags + html.slice(end);
  return Buffer.isBuffer(bytes) ? Buffer.from(out, 'utf8') : out;
}
