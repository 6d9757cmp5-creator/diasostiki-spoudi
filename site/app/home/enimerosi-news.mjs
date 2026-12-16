import { parseDate, validateFeed } from './enimerosi-core.mjs?v=3';

// Article-specific images declared by the official sources. The shared Telegram feed is unchanged.
const articlePhotos = Object.freeze({
  "eoppep-odigoi-katartisis-diasostis": {
    "url": "https://www.eoppep.gr/wp-content/uploads/odigoi_katartisis-9b22a5e7.webp",
    "alt": "Εικόνα από τη δημοσίευση των οδηγών κατάρτισης του ΕΟΠΠΕΠ",
    "caption": "Εικόνα άρθρου · ΕΟΠΠΕΠ"
  },
  "ecdc-anapnefstikoi-ioi-2026-w49": {
    "url": "https://www.ecdc.europa.eu/sites/default/files/styles/metatag_image_large/public/images/flu-infographic_2026_week49.png?itok=QFe9lhA0",
    "alt": "Γράφημα του ECDC για τη γρίπη την εβδομάδα 49 του 2026",
    "caption": "Εικόνα άρθρου · ECDC"
  },
  "who-trauma-kits-oukraia-2026": {
    "url": "https://cdn.who.int/media/images/librariesprovider2/default-album/news-images/who-delivers-trauma-kits-to-support-hospitals-in-ukraine-amid-a-sharp-rise-in-civilian-casualties-tmb.tmb-1200v.jpg?sfvrsn=32353a83_4",
    "alt": "Φωτογραφία από το άρθρο για τη στήριξη νοσοκομείων στην Ουκρανία",
    "caption": "Εικόνα άρθρου · ΠΟΥ"
  },
  "ema-farmakeftiki-nomothesia-2026": {
    "url": "https://www.ema.europa.eu/sites/default/files/styles/ema_smp_opengraph/public/2025-12/2025-12_NPL_WEB_slider.png.webp?itok=a434vPMK",
    "alt": "Εικόνα του EMA για τη φαρμακευτική νομοθεσία",
    "caption": "Εικόνα άρθρου · EMA"
  },
  "ecdc-prolipsi-gripi-2026": {
    "url": "https://www.ecdc.europa.eu/sites/default/files/styles/metatag_image_large/public/images/Flu-Social-Media-2%20copy.png?itok=MTGBoiCd",
    "alt": "Ενημερωτική εικόνα του ECDC για την πρόληψη της γρίπης",
    "caption": "Εικόνα άρθρου · ECDC"
  },
  "who-tep-notia-oukrania-2026": {
    "url": "https://cdn.who.int/media/images/librariesprovider2/default-album/news-images/1-(2)-(2).tmb-1200v.jpg?sfvrsn=3dd64c00_4",
    "alt": "Φωτογραφία από το άρθρο για τις υπηρεσίες επειγόντων στην Ουκρανία",
    "caption": "Εικόνα άρθρου · ΠΟΥ"
  },
  "ema-mflusiva-2026": {
    "url": "https://www.ema.europa.eu/sites/default/files/styles/ema_smp_opengraph/public/2026-06/2026_CHMP_WEB_AD486628907_0.png.webp?itok=Qucz1sa3",
    "alt": "Εικόνα του EMA για τη συνεδρίαση της επιτροπής CHMP",
    "caption": "Εικόνα άρθρου · EMA"
  }
});

const newsTypes = new Set(['news', 'event', 'announcement', 'protocol', 'drug']);
const list = document.querySelector('[data-news-list]');
const status = document.querySelector('[data-news-state]');
const dateFormat = new Intl.DateTimeFormat('el-GR', {
  dateStyle: 'medium', timeZone: 'Europe/Athens'
});
function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function render(post) {
  const article = node('article', 'news-card');
  const photo = articlePhotos[post.id] ?? post.image;
  if (photo) {
    const figure = node('figure', 'news-photo');
    const img = node('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.alt = photo.alt;
    img.addEventListener('error', () => figure.remove(), { once: true });
    img.src = photo.url;
    figure.append(img, node('figcaption', '', photo.caption));
    article.append(figure);
  }

  const body = node('div', 'news-body');
  const meta = node('p', 'news-meta');
  const date = node('time', '', dateFormat.format(parseDate(post.publishedAt)));
  date.dateTime = post.publishedAt;
  meta.append(node('span', '', post.topic), ' · ', date);
  const title = node('h2', '', post.title);
  const summary = node('p', 'news-summary', post.text.replaceAll('{source}', post.source.name));
  const source = node('a', 'news-source', post.source.name);
  source.href = post.source.url;
  source.setAttribute('aria-label', `Πηγή: ${post.source.name} · ${post.title}`);
  body.append(meta, title, summary, source);
  article.append(body);
  return article;
}

async function start() {
  try {
    const response = await fetch(new URL('../../content/enimerosi/posts.json', import.meta.url), {
      headers: { accept: 'application/json' }
    });
    if (!response.ok) throw new Error('News unavailable');
    const feed = await response.json();
    if (!Array.isArray(feed?.posts)) throw new Error('Invalid news feed');
    const posts = validateFeed(feed).posts.filter(post => newsTypes.has(post.kind))
      .sort((a, b) => parseDate(b.publishedAt) - parseDate(a.publishedAt));
    list.replaceChildren(...posts.map(render));
    status.textContent = posts.length ? '' : 'Δεν υπάρχουν διαθέσιμες ειδήσεις.';
    status.hidden = posts.length > 0;
  } catch {
    status.textContent = 'Οι ειδήσεις δεν φορτώθηκαν. Δοκίμασε ανανέωση της σελίδας.';
  }
}
if (list && status) void start();
